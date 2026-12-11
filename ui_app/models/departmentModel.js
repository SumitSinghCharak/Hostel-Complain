const db = require('../database/database');

const DepartmentModel = {
    /**
     * Retrieves all dynamic departments ordered alphabetically (case-insensitive)
     * @returns {Array<Object>} List of departments
     */
    findAll: () => {
        const stmt = db.prepare(`SELECT * FROM departments ORDER BY name COLLATE NOCASE ASC`);
        return stmt.all();
    },

    /**
     * Retrieves an array of all department names
     * @returns {Array<string>} List of department names
     */
    getAllNames: () => {
        const stmt = db.prepare(`SELECT name FROM departments ORDER BY name COLLATE NOCASE ASC`);
        return stmt.all().map(d => d.name);
    },

    /**
     * Finds a department by name (case-insensitive match)
     * @param {string} name - Department name
     * @returns {Object|undefined} Department record
     */
    findByName: (name) => {
        if (!name || typeof name !== 'string') return undefined;
        const stmt = db.prepare(`SELECT * FROM departments WHERE name = ? COLLATE NOCASE`);
        return stmt.get(name.trim());
    },

    /**
     * Finds a department by ID
     * @param {number|string} id - Department ID
     * @returns {Object|undefined} Department record
     */
    findById: (id) => {
        const stmt = db.prepare(`SELECT * FROM departments WHERE id = ?`);
        return stmt.get(id);
    },

    /**
     * Checks if a department name already exists (case-insensitive)
     * @param {string} name - Department name
     * @returns {boolean} True if exists
     */
    exists: (name) => {
        if (!name || typeof name !== 'string') return false;
        const stmt = db.prepare(`SELECT count(*) as count FROM departments WHERE name = ? COLLATE NOCASE`);
        return stmt.get(name.trim()).count > 0;
    },

    /**
     * Creates a new dynamic department
     * Validates name length, characters, and case-insensitive uniqueness
     * @param {Object} param0 - { name, isNlpRouted }
     * @returns {Object} Created department record
     */
    create: ({ name, isNlpRouted = 0 }) => {
        if (!name || typeof name !== 'string') {
            throw new Error('Department name is required.');
        }

        const trimmed = name.trim();

        if (trimmed.length < 2 || trimmed.length > 50) {
            throw new Error('Department name must be between 2 and 50 characters.');
        }

        // Prevent duplicate department names, ignoring capitalization
        if (DepartmentModel.exists(trimmed)) {
            throw new Error(`Department '${trimmed}' already exists (department names are case-insensitive).`);
        }

        const stmt = db.prepare(`
            INSERT INTO departments (name, is_nlp_routed)
            VALUES (?, ?)
        `);

        const info = stmt.run(trimmed, isNlpRouted ? 1 : 0);
        return DepartmentModel.findById(info.lastInsertRowid);
    },

    /**
     * Retrieves all departments with associated metrics (active accounts & assigned complaints)
     * @returns {Array<Object>} List of departments with stats
     */
    getStats: () => {
        const stmt = db.prepare(`
            SELECT 
                d.id, 
                d.name, 
                d.is_nlp_routed, 
                d.created_at,
                (SELECT COUNT(*) FROM users WHERE role = 'Department' AND LOWER(department_name) = LOWER(d.name)) as account_count,
                (SELECT COUNT(*) FROM complaints WHERE LOWER(department_name) = LOWER(d.name)) as complaint_count
            FROM departments d
            ORDER BY d.name COLLATE NOCASE ASC
        `);
        return stmt.all();
    }
};

module.exports = DepartmentModel;
