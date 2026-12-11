/**
 * Test Suite for Admin Reopen Feedback & Student Visibility
 */
const http = require('http');
const app = require('../server');
const ComplaintModel = require('../models/complaintModel');
const db = require('../database/database');

let server;
const PORT = 3003;

function request(options, postData = null, cookie = null) {
    return new Promise((resolve, reject) => {
        const headers = options.headers || {};
        if (cookie) {
            headers['Cookie'] = cookie;
        }
        if (postData) {
            headers['Content-Type'] = 'application/x-www-form-urlencoded';
            headers['Content-Length'] = Buffer.byteLength(postData);
        }

        const req = http.request({
            hostname: '127.0.0.1',
            port: PORT,
            path: options.path,
            method: options.method || 'GET',
            headers: headers
        }, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                const setCookieHeader = res.headers['set-cookie'];
                const sessionCookie = setCookieHeader ? setCookieHeader[0].split(';')[0] : cookie;
                resolve({
                    statusCode: res.statusCode,
                    headers: res.headers,
                    location: res.headers['location'],
                    body: body,
                    cookie: sessionCookie
                });
            });
        });

        req.on('error', reject);
        if (postData) req.write(postData);
        req.end();
    });
}

async function runTests() {
    server = app.listen(PORT, async () => {
        console.log('\n======================================================');
        console.log('Testing Admin Reopen Feedback & Student Visibility');
        console.log('======================================================\n');

        try {
            // Step 1: Create a test complaint and resolve it
            console.log("Step 1: Setting up a Resolved complaint in database...");
            const created = ComplaintModel.create({
                studentId: 'STU101',
                complaintText: 'Study lamp in room 305 switch is defective',
                departmentName: 'Electrical'
            });
            ComplaintModel.resolveByDepartment(created.id, 'Electrical', 'Replaced switch mechanism');
            const resolvedCheck = ComplaintModel.findById(created.id);
            if (resolvedCheck.status !== 'Resolved') {
                throw new Error("Failed to set complaint to Resolved state");
            }
            console.log(`  PASS: Complaint #${created.id} is Resolved.`);

            // Step 2: Log in as Admin
            console.log("\nStep 2: Authenticating as Admin...");
            const adminLogin = await request(
                { path: '/login', method: 'POST' },
                'user_id=admin&password=admin123'
            );
            const adminCookie = adminLogin.cookie;
            console.log("  PASS: Admin authenticated.");

            // Step 3: Admin reopens the complaint with feedback
            console.log("\nStep 3: Admin reopening complaint with feedback...");
            const testFeedback = "Student reports switch is overheating and sparking. Please re-inspect wiring urgently.";
            const reopenRes = await request(
                { path: `/admin/complaints/${created.id}/reopen`, method: 'POST' },
                `admin_feedback=${encodeURIComponent(testFeedback)}`,
                adminCookie
            );
            if (reopenRes.statusCode !== 302) {
                throw new Error(`Reopen failed with status ${reopenRes.statusCode}`);
            }
            console.log("  PASS: Reopen POST request submitted successfully.");

            // Step 4: Verify Database Record
            console.log("\nStep 4: Verifying complaint record in database...");
            const reopenedInDb = ComplaintModel.findById(created.id);
            if (reopenedInDb.status !== 'Open') {
                throw new Error(`Expected status Open, got ${reopenedInDb.status}`);
            }
            if (reopenedInDb.admin_feedback !== testFeedback) {
                throw new Error(`Expected admin_feedback "${testFeedback}", got "${reopenedInDb.admin_feedback}"`);
            }
            console.log(`  PASS: Database status is 'Open' and admin_feedback is saved: "${reopenedInDb.admin_feedback}"`);

            // Step 5: Log in as Student and check Student Dashboard
            console.log("\nStep 5: Logging in as Student STU101 to check visibility...");
            const studentLogin = await request(
                { path: '/login', method: 'POST' },
                'user_id=STU101&password=student123'
            );
            const studentCookie = studentLogin.cookie;

            const studentDash = await request(
                { path: '/student/dashboard', method: 'GET' },
                null,
                studentCookie
            );
            if (!studentDash.body.includes('Admin Reopen Feedback:') || !studentDash.body.includes(testFeedback)) {
                throw new Error("Admin Reopen Feedback is not visible on Student Dashboard!");
            }
            console.log("  PASS: Admin feedback is clearly visible to the Student in their Complaint Details.");

            // Step 6: Check visibility on Department Dashboard
            console.log("\nStep 6: Checking visibility on Department Dashboard...");
            const deptLogin = await request(
                { path: '/login', method: 'POST' },
                'user_id=dept_electrical&password=dept123'
            );
            const deptCookie = deptLogin.cookie;

            const deptDash = await request(
                { path: '/department/dashboard', method: 'GET' },
                null,
                deptCookie
            );
            if (!deptDash.body.includes('Admin Reopen Reason:') || !deptDash.body.includes(testFeedback)) {
                throw new Error("Admin Reopen Reason is not visible on Department Dashboard!");
            }
            console.log("  PASS: Admin feedback is visible to the Department.");

            // Step 7: Check visibility on Admin Complaints Monitor
            console.log("\nStep 7: Checking visibility on Admin Complaints page...");
            const adminComplaintsPage = await request(
                { path: '/admin/complaints', method: 'GET' },
                null,
                adminCookie
            );
            if (!adminComplaintsPage.body.includes('Admin Reopen Note:') || !adminComplaintsPage.body.includes(testFeedback)) {
                throw new Error("Admin Reopen Note is not visible on Admin Complaints page!");
            }
            console.log("  PASS: Admin feedback is visible in Admin Complaints table.");

            // Clean up test complaint
            db.prepare('DELETE FROM complaints WHERE id = ?').run(created.id);

            console.log('\n======================================================');
            console.log('ADMIN REOPEN FEEDBACK FEATURE VERIFIED 100% SUCCESSFULLY');
            console.log('======================================================\n');
        } catch (err) {
            console.error('\nTEST FAILED:', err.message);
            process.exitCode = 1;
        } finally {
            server.close(() => process.exit(process.exitCode || 0));
        }
    });
}

runTests();
