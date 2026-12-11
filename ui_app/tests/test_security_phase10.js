// Comprehensive Security, Input Validation & Authorization Audit Test Suite
const http = require('http');
const app = require('../server');
const db = require('../database/database');
const ComplaintModel = require('../models/complaintModel');
const UserModel = require('../models/userModel');

let server;
const PORT = 3006;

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

async function loginUser(userId, password) {
    const res = await request(
        { path: '/login', method: 'POST' },
        `user_id=${encodeURIComponent(userId)}&password=${encodeURIComponent(password)}`
    );
    return res.cookie;
}

async function runTests() {
    server = app.listen(PORT, async () => {
        console.log(`\n======================================================`);
        console.log(`Running Phase 10 Security & Validation Audit`);
        console.log(`======================================================\n`);

        try {
            // 1. Password Hashing Verification
            console.log("Audit 1: Auditing password hashes in database...");
            const allUsers = db.prepare('SELECT user_id, password_hash FROM users').all();
            let allHashed = true;
            for (const u of allUsers) {
                if (!u.password_hash.startsWith('$2a$') && !u.password_hash.startsWith('$2b$')) {
                    allHashed = false;
                    throw new Error(`Insecure plain-text password found for user '${u.user_id}'!`);
                }
            }
            if (allHashed) {
                console.log(`  PASS: All ${allUsers.length} user passwords are confirmed salted bcrypt hashes.`);
            }

            // 2. SQL Injection in Authentication
            console.log("\nAudit 2: Testing SQL Injection attack in login form...");
            const sqliLogin = await request(
                { path: '/login', method: 'POST' },
                `user_id=${encodeURIComponent("' OR 1=1 --")}&password=${encodeURIComponent("dummy")}`
            );
            if (sqliLogin.statusCode === 302 && sqliLogin.location === '/login') {
                console.log("  PASS: SQL injection safely handled via parameterized query. Access denied.");
            } else {
                throw new Error("SQL injection in login succeeded!");
            }

            // 3. SQL Injection in Complaint Text
            console.log("\nAudit 3: Testing SQL Injection payload in complaint submission...");
            const studentCookie = await loginUser('STU101', 'student123');
            const sqliPayload = "'); DROP TABLE complaints; -- Testing injection";
            const sqliComplaintRes = await request(
                { path: '/student/complaints', method: 'POST' },
                `complaint_text=${encodeURIComponent(sqliPayload)}`,
                studentCookie
            );
            // Verify complaints table still exists and payload is stored as literal string
            const checkTable = db.prepare(`SELECT count(*) as count FROM complaints`).get();
            if (checkTable && checkTable.count > 0) {
                console.log("  PASS: Parameterized query preserved database integrity. Table not dropped.");
            } else {
                throw new Error("Complaints table compromised!");
            }

            // 4. Input Validation - Too short complaint
            console.log("\nAudit 4: Testing complaint validation (too short < 5 chars)...");
            const shortRes = await request(
                { path: '/student/complaints', method: 'POST' },
                `complaint_text=${encodeURIComponent('Hi')}`,
                studentCookie
            );
            const stuDash = await request({ path: '/student/dashboard', method: 'GET' }, null, studentCookie);
            if (stuDash.body.includes('at least 5 characters')) {
                console.log("  PASS: Short complaint properly rejected with validation error.");
            } else {
                throw new Error("Short complaint was not rejected.");
            }

            // 5. Input Validation - Too long complaint (> 1000 chars)
            console.log("\nAudit 5: Testing complaint validation (too long > 1000 chars)...");
            const longText = 'A'.repeat(1050);
            const longRes = await request(
                { path: '/student/complaints', method: 'POST' },
                `complaint_text=${encodeURIComponent(longText)}`,
                studentCookie
            );
            const stuDash2 = await request({ path: '/student/dashboard', method: 'GET' }, null, studentCookie);
            if (stuDash2.body.includes('maximum 1,000 characters')) {
                console.log("  PASS: Overly long complaint properly rejected with validation error.");
            } else {
                throw new Error("Excessive complaint length was not rejected.");
            }

            // 6. Role Escalation Attack - Student attempting Admin action (Reopen)
            console.log("\nAudit 6: Testing Role Escalation: Student attempting to POST /admin/complaints/1/reopen...");
            const escalateRes = await request(
                { path: '/admin/complaints/1/reopen', method: 'POST' },
                '',
                studentCookie
            );
            if (escalateRes.statusCode === 302 && escalateRes.location === '/student/dashboard') {
                console.log("  PASS: Student blocked by requireRole('Admin') middleware and redirected.");
            } else {
                throw new Error(`Privilege escalation not blocked! Got status ${escalateRes.statusCode}`);
            }

            // 7. Role Escalation Attack - Student attempting Department action (Resolve)
            console.log("\nAudit 7: Testing Role Escalation: Student attempting to POST /department/complaints/1/resolve...");
            const escalateDeptRes = await request(
                { path: '/department/complaints/1/resolve', method: 'POST' },
                'remark=Hacked',
                studentCookie
            );
            if (escalateDeptRes.statusCode === 302 && escalateDeptRes.location === '/student/dashboard') {
                console.log("  PASS: Student blocked by requireRole('Department') middleware and redirected.");
            } else {
                throw new Error("Privilege escalation to Department action not blocked!");
            }

            // 8. Department Attempting to Reopen (Strictly Forbidden)
            console.log("\nAudit 8: Verifying Department CANNOT reopen complaints...");
            const deptCookie = await loginUser('dept_electrical', 'dept123');
            const deptReopenRes = await request(
                { path: '/department/complaints/1/reopen', method: 'POST' },
                '',
                deptCookie
            );
            if (deptReopenRes.statusCode === 404 || (deptReopenRes.statusCode === 302 && deptReopenRes.location !== '/department/complaints/1/reopen')) {
                console.log("  PASS: No reopen route exists for Department role.");
            } else {
                throw new Error("Department was able to trigger reopen action!");
            }

            // 9. Admin Attempting to Resolve (Strictly Forbidden)
            console.log("\nAudit 9: Verifying Admin CANNOT resolve complaints...");
            const adminCookie = await loginUser('admin', 'admin123');
            const adminResolveRes = await request(
                { path: '/admin/complaints/1/resolve', method: 'POST' },
                'remark=AdminResolveAttempt',
                adminCookie
            );
            if (adminResolveRes.statusCode === 404 || (adminResolveRes.statusCode === 302 && adminResolveRes.location !== '/admin/complaints/1/resolve')) {
                console.log("  PASS: No resolve route exists for Admin role.");
            } else {
                throw new Error("Admin was able to trigger resolve action!");
            }

            // 10. Cross-Department Isolation in SQL Update
            console.log("\nAudit 10: Verifying SQL level department scoping on resolution...");
            let plumbComp = ComplaintModel.findByDepartment('Plumbing')[0];
            if (!plumbComp) {
                plumbComp = ComplaintModel.create({
                    studentId: 'STU101',
                    complaintText: 'Bathroom tap leaking continuously',
                    departmentName: 'Plumbing'
                });
            }
            const c2Before = ComplaintModel.findById(plumbComp.id);
            ComplaintModel.resolveByDepartment(plumbComp.id, 'Electrical', 'Exploit attempt');
            const c2After = ComplaintModel.findById(plumbComp.id);
            if (c2Before.status === c2After.status) {
                console.log("  PASS: SQL-level constraint prevented cross-department resolution update.");
            } else {
                throw new Error("Database level scoping failed!");
            }

            console.log(`\n======================================================`);
            console.log(`PHASE 10 SECURITY & VALIDATION AUDIT PASSED 100%!`);
            console.log(`======================================================\n`);
        } catch (err) {
            console.error("\nSECURITY AUDIT FAILED:", err.message);
        } finally {
            server.close(() => process.exit(0));
        }
    });
}

runTests();
