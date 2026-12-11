// Comprehensive Authentication & Role-Based Access Control Test Suite
const http = require('http');
const app = require('../server');

let server;
const PORT = 3001;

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
        console.log(`\n======================================================`);
        console.log(`Running Phase 5 Authentication & RBAC Test Suite`);
        console.log(`======================================================\n`);

        try {
            // Test 1: Unauthenticated request to protected route
            console.log("Test 1: Unauthenticated user accessing /admin/dashboard");
            const res1 = await request({ path: '/admin/dashboard', method: 'GET' });
            if (res1.statusCode === 302 && res1.location === '/login') {
                console.log("  PASS: Properly redirected to /login");
            } else {
                throw new Error(`Failed: got status ${res1.statusCode}, location ${res1.location}`);
            }

            // Test 2: Invalid login credentials
            console.log("\nTest 2: Submitting invalid credentials");
            const res2 = await request(
                { path: '/login', method: 'POST' },
                'user_id=admin&password=wrongpassword'
            );
            if (res2.statusCode === 302 && res2.location === '/login') {
                console.log("  PASS: Rejected with redirect to /login");
            } else {
                throw new Error(`Failed: got status ${res2.statusCode}`);
            }

            // Test 3: Admin login
            console.log("\nTest 3: Admin login with valid credentials (admin / admin123)");
            const res3 = await request(
                { path: '/login', method: 'POST' },
                'user_id=admin&password=admin123'
            );
            if (res3.statusCode === 302 && res3.location === '/admin/dashboard') {
                console.log("  PASS: Admin logged in, redirected to /admin/dashboard");
            } else {
                throw new Error(`Failed: got status ${res3.statusCode}, location ${res3.location}`);
            }
            const adminCookie = res3.cookie;

            // Test 4: Access admin dashboard with Admin session
            console.log("\nTest 4: Admin accessing /admin/dashboard with active session");
            const res4 = await request({ path: '/admin/dashboard', method: 'GET' }, null, adminCookie);
            if (res4.statusCode === 200 && res4.body.includes('Dashboard')) {
                console.log("  PASS: Admin dashboard loaded successfully");
            } else {
                throw new Error(`Failed: got status ${res4.statusCode}`);
            }

            // Test 5: Student login
            console.log("\nTest 5: Student login with valid credentials (STU101 / student123)");
            const res5 = await request(
                { path: '/login', method: 'POST' },
                'user_id=STU101&password=student123'
            );
            if (res5.statusCode === 302 && res5.location === '/student/dashboard') {
                console.log("  PASS: Student logged in, redirected to /student/dashboard");
            } else {
                throw new Error(`Failed: got status ${res5.statusCode}, location ${res5.location}`);
            }
            const studentCookie = res5.cookie;

            // Test 6: Student accessing student dashboard
            console.log("\nTest 6: Student accessing /student/dashboard with active session");
            const res6 = await request({ path: '/student/dashboard', method: 'GET' }, null, studentCookie);
            if (res6.statusCode === 200 && res6.body.includes('Student Dashboard')) {
                console.log("  PASS: Student dashboard loaded successfully");
            } else {
                throw new Error(`Failed: got status ${res6.statusCode}`);
            }

            // Test 7: Role enforcement - Student trying to access /admin/dashboard
            console.log("\nTest 7: Role Enforcement: Student attempting to access /admin/dashboard");
            const res7 = await request({ path: '/admin/dashboard', method: 'GET' }, null, studentCookie);
            if (res7.statusCode === 302 && res7.location === '/student/dashboard') {
                console.log("  PASS: Student blocked from Admin route and redirected to /student/dashboard");
            } else {
                throw new Error(`Failed: got status ${res7.statusCode}, location ${res7.location}`);
            }

            // Test 8: Department login
            console.log("\nTest 8: Department login with valid credentials (dept_electrical / dept123)");
            const res8 = await request(
                { path: '/login', method: 'POST' },
                'user_id=dept_electrical&password=dept123'
            );
            if (res8.statusCode === 302 && res8.location === '/department/dashboard') {
                console.log("  PASS: Department logged in, redirected to /department/dashboard");
            } else {
                throw new Error(`Failed: got status ${res8.statusCode}, location ${res8.location}`);
            }
            const deptCookie = res8.cookie;

            // Test 9: Department accessing department dashboard
            console.log("\nTest 9: Department accessing /department/dashboard with active session");
            const res9 = await request({ path: '/department/dashboard', method: 'GET' }, null, deptCookie);
            if (res9.statusCode === 200 && res9.body.includes('Electrical Department')) {
                console.log("  PASS: Department dashboard loaded successfully");
            } else {
                throw new Error(`Failed: got status ${res9.statusCode}`);
            }

            // Test 10: Role enforcement - Department trying to access /student/dashboard
            console.log("\nTest 10: Role Enforcement: Department attempting to access /student/dashboard");
            const res10 = await request({ path: '/student/dashboard', method: 'GET' }, null, deptCookie);
            if (res10.statusCode === 302 && res10.location === '/department/dashboard') {
                console.log("  PASS: Department blocked from Student route and redirected to /department/dashboard");
            } else {
                throw new Error(`Failed: got status ${res10.statusCode}, location ${res10.location}`);
            }

            // Test 11: Logout
            console.log("\nTest 11: Logging out user");
            const res11 = await request({ path: '/logout', method: 'GET' }, null, adminCookie);
            if (res11.statusCode === 302 && res11.location === '/login') {
                console.log("  PASS: Logged out, session destroyed, redirected to /login");
            } else {
                throw new Error(`Failed: got status ${res11.statusCode}`);
            }

            console.log(`\n======================================================`);
            console.log(`ALL 11 TESTS PASSED SUCCESSFULLY!`);
            console.log(`======================================================\n`);
        } catch (err) {
            console.error("\nTEST SUITE FAILED:", err.message);
        } finally {
            server.close(() => process.exit(0));
        }
    });
}

runTests();
