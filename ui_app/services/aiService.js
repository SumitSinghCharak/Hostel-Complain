/**
 * AI Service - Integrates Node.js backend with Python Flask NLP Service
 * Communicates via HTTP GET /api/categories and POST /api/classify
 * Exclusively uses trained Machine Learning models (zero regex/keyword matching)
 */

const getAiServerUrl = () => {
    return process.env.AI_SERVER_URL || 'http://localhost:5000';
};

// Full list of 22 categories supported by the trained NLP classifier
const DEFAULT_SUPPORTED_CATEGORIES = [
    'Air Conditioning',
    'Cleaning',
    'Common Area',
    'Common Kitchen',
    'Electrical',
    'Elevator',
    'Food/Mess',
    'Hostel Administration',
    'Hot Water',
    'Internet',
    'Laundry',
    'Maintenance',
    'Medical/First Aid',
    'Mosquito/Pest Control',
    'Noise/Disturbance',
    'Parking',
    'Plumbing',
    'Room/Facilities',
    'Security',
    'Study Room',
    'Waste Management',
    'Water Cooler/Drinking Water'
];

let cachedCategories = null;
let lastCacheTime = 0;
const CACHE_TTL_MS = 30000; // Cache for 30 seconds to minimize HTTP roundtrips while keeping dynamic

const aiService = {
    /**
     * Checks if the Flask NLP API is online and loaded
     * @returns {Promise<boolean>}
     */
    checkHealth: async () => {
        const baseUrl = getAiServerUrl();
        const url = `${baseUrl}/health`;
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);

            const response = await fetch(url, {
                method: 'GET',
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (response.ok) {
                const data = await response.json();
                return data.status === 'ok';
            }
            return false;
        } catch (error) {
            return false;
        }
    },

    /**
     * Dynamically fetches the full list of categories supported by the trained NLP model
     * @param {boolean} forceRefresh - If true, bypasses the in-memory cache
     * @returns {Promise<Array<string>>}
     */
    getSupportedCategories: async (forceRefresh = false) => {
        const now = Date.now();
        if (!forceRefresh && cachedCategories && (now - lastCacheTime < CACHE_TTL_MS)) {
            return cachedCategories;
        }

        const baseUrl = getAiServerUrl();
        const url = `${baseUrl}/api/categories`;

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);

            const response = await fetch(url, {
                method: 'GET',
                signal: controller.signal
            });
            clearTimeout(timeoutId);

            if (response.ok) {
                const data = await response.json();
                if (data && Array.isArray(data.categories) && data.categories.length > 0) {
                    cachedCategories = data.categories;
                    lastCacheTime = now;
                    return cachedCategories;
                }
            }
        } catch (err) {
            // If AI server is temporarily unreachable, fall back to cached or default categories
        }

        if (cachedCategories) {
            return cachedCategories;
        }
        return DEFAULT_SUPPORTED_CATEGORIES;
    },

    /**
     * Checks if a given department name matches any category supported by the model (case-insensitive)
     * @param {string} departmentName
     * @returns {Promise<{ isValid: boolean, canonicalName?: string }>}
     */
    validateDepartmentName: async (departmentName) => {
        if (!departmentName || typeof departmentName !== 'string') {
            return { isValid: false };
        }
        const trimmed = departmentName.trim().toLowerCase();
        const supported = await aiService.getSupportedCategories();
        const matched = supported.find(c => c.toLowerCase() === trimmed);
        return {
            isValid: Boolean(matched),
            canonicalName: matched || null
        };
    },

    /**
     * Sends complaint text to the Python Flask NLP API for offline ML prediction
     * Uses the trained scikit-learn LogisticRegression classifier and TF-IDF vectorizer.
     * Contains NO regex or keyword pattern matching.
     * @param {string} complaintText
     * @returns {Promise<string>} The predicted department name
     */
    classifyComplaint: async (complaintText) => {
        if (!complaintText || typeof complaintText !== 'string' || complaintText.trim().length === 0) {
            throw new Error('Complaint text cannot be empty.');
        }

        const baseUrl = getAiServerUrl();
        const url = `${baseUrl}/api/classify`;

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 5000);

            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ complaint_text: complaintText.trim() }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                const errorBody = await response.json().catch(() => ({}));
                const message = errorBody.error || `AI server returned HTTP ${response.status}`;
                throw new Error(message);
            }

            const data = await response.json();

            if (!data || !data.department_name) {
                throw new Error('Invalid response structure from NLP service.');
            }

            const department = data.department_name.trim();
            const supported = await aiService.getSupportedCategories();

            // Verify predicted department is among supported categories
            const matched = supported.find(c => c.toLowerCase() === department.toLowerCase());
            if (!matched) {
                throw new Error(`NLP service returned unsupported department: ${department}`);
            }

            return matched;
        } catch (error) {
            // Distinguish network connection failures from application errors
            if (error.name === 'AbortError') {
                throw new Error('AI Classification Service timed out. Please verify that the Flask server is running.');
            } else if (error.code === 'ECONNREFUSED' || error.message.includes('fetch failed')) {
                throw new Error(`Unable to connect to AI Classification Service at ${baseUrl}. Ensure the Python Flask server is running.`);
            }
            throw error;
        }
    }
};

module.exports = aiService;

