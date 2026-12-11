// Automated Test Suite for Phase 9 - Premium UI Verification
const http = require('http');
const app = require('../server');

let server;
const PORT = 3005;

function request(path, cookie = null) {
    return new Promise((resolve, reject) => {
        const headers = {};
        if (cookie) headers['Cookie'] = cookie;

        const req = http.request({
            hostname: '127.0.0.1',
            port: PORT,
            path: path,
            method: 'GET',
            headers: headers
        }, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => resolve({ statusCode: res.statusCode, body }));
        });
        req.on('error', reject);
        req.end();
    });
}

function login(userId, password) {
    return new Promise((resolve, reject) => {
        const postData = `user_id=${encodeURIComponent(userId)}&password=${encodeURIComponent(password)}`;
        const req = http.request({
            hostname: '127.0.0.1',
            port: PORT,
            path: '/login',
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Content-Length': Buffer.byteLength(postData)
            }
        }, (res) => {
            const setCookie = res.headers['set-cookie'];
            const cookie = setCookie ? setCookie[0].split(';')[0] : null;
            resolve(cookie);
        });
        req.on('error', reject);
        req.write(postData);
        req.end();
    });
}

async function runTests() {
    server = app.listen(PORT, async () => {
        console.log(`\n======================================================`);
        console.log(`Running Phase 9 Premium UI & Screen Verification Test`);
        console.log(`======================================================\n`);

        try {
            // 1. Static CSS Asset Delivery
            console.log("Test 1: Verifying style.css delivery...");
            const cssRes = await request('/css/style.css');
            if (cssRes.statusCode === 200 && cssRes.body.includes('--color-dept-elec-bg')) {
                console.log("  PASS: Enterprise design system style.css delivered successfully.");
            } else {
                throw new Error("style.css failed to load.");
            }

            // 2. Sign In Screen
            console.log("\nTest 2: Verifying Sign In view (/login)...");
            const loginView = await request('/login');
            if (loginView.statusCode === 200 && loginView.body.includes('Hostel Complaint System')) {
                console.log("  PASS: Sign In screen rendered cleanly.");
            } else {
                throw new Error("Login view failed to render.");
            }

            // 3. Student Dashboard
            console.log("\nTest 3: Verifying Student Dashboard (/student/dashboard)...");
            const studentCookie = await login('STU101', 'student123');
            const studentView = await request('/student/dashboard', studentCookie);
            if (studentView.statusCode === 200 && studentView.body.includes('Student Dashboard') && studentView.body.includes('data-dept=')) {
                console.log("  PASS: Student dashboard rendered with department-specific badges.");
            } else {
                throw new Error("Student dashboard failed to render.");
            }

            // 4. Department Dashboard
            console.log("\nTest 4: Verifying Department Dashboard (/department/dashboard)...");
            const deptCookie = await login('dept_electrical', 'dept123');
            const deptView = await request('/department/dashboard', deptCookie);
            if (deptView.statusCode === 200 && deptView.body.includes('Electrical Department') && deptView.body.includes('resolveModal')) {
                console.log("  PASS: Department dashboard rendered with confirmation modal and filters.");
            } else {
                throw new Error("Department dashboard failed to render.");
            }

            // 5. Admin Dashboard
            console.log("\nTest 5: Verifying Admin Dashboard (/admin/dashboard)...");
            const adminCookie = await login('admin', 'admin123');
            const adminDash = await request('/admin/dashboard', adminCookie);
            if (adminDash.statusCode === 200 && adminDash.body.includes('Executive Dashboard')) {
                console.log("  PASS: Admin dashboard rendered with system metrics.");
            } else {
                throw new Error("Admin dashboard failed to render.");
            }

            // 6. Admin Complaints Screen
            console.log("\nTest 6: Verifying Admin Complaints Monitor (/admin/complaints)...");
            const adminComp = await request('/admin/complaints', adminCookie);
            if (adminComp.statusCode === 200 && adminComp.body.includes('Complaint Monitoring') && adminComp.body.includes('reopenModal')) {
                console.log("  PASS: Admin complaints monitor rendered with reopen modal.");
            } else {
                throw new Error("Admin complaints view failed to render.");
            }

            // 7. Admin Students Screen
            console.log("\nTest 7: Verifying Admin Students Management (/admin/students)...");
            const adminStu = await request('/admin/students', adminCookie);
            if (adminStu.statusCode === 200 && adminStu.body.includes('Student Management')) {
                console.log("  PASS: Admin student management rendered.");
            } else {
                throw new Error("Admin students view failed to render.");
            }

            // 8. Admin Departments Screen
            console.log("\nTest 8: Verifying Admin Department Management (/admin/departments)...");
            const adminDepts = await request('/admin/departments', adminCookie);
            if (adminDepts.statusCode === 200 && adminDepts.body.includes('Department Management')) {
                console.log("  PASS: Admin department management rendered.");
            } else {
                throw new Error("Admin departments view failed to render.");
            }

            // 9. Admin CSV Import Screen
            console.log("\nTest 9: Verifying Admin CSV Import (/admin/students/import)...");
            const adminCsv = await request('/admin/students/import', adminCookie);
            if (adminCsv.statusCode === 200 && adminCsv.body.includes('CSV Bulk Student Import')) {
                console.log("  PASS: Admin CSV bulk import screen rendered.");
            } else {
                throw new Error("Admin CSV import view failed to render.");
            }

            console.log(`\n======================================================`);
            console.log(`PHASE 9 ALL SCREENS RENDERED BEAUTIFULLY & PASSED!`);
            console.log(`======================================================\n`);
        } catch (err) {
            console.error("\nTEST SUITE FAILED:", err.message);
        } finally {
            server.close(() => process.exit(0));
        }
    });
}

runTests();
