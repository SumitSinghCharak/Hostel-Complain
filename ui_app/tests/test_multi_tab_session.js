/**
 * Multi-Tab & Multi-Role Session Isolation Test Suite
 * 
 * Validates that multiple browser tabs using the same cookie jar / browser session
 * maintain 100% independent authentication, roles, and navigation states without
 * switching or colliding.
 */
const http = require('http');
const app = require('../server');

let server;
const PORT = 3002;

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
        console.log('Testing Multi-Tab Session Isolation & Role Independence');
        console.log('======================================================\n');

        try {
            // STEP 1: Tab 1 logs in as Admin
            console.log("Step 1: Browser Tab 1 logging in as Admin (admin / admin123)...");
            const resTab1Login = await request(
                { path: '/login', method: 'POST' },
                'user_id=admin&password=admin123&tab_id=tab_admin_001'
            );
            if (resTab1Login.statusCode !== 302 || !resTab1Login.location.includes('/admin/dashboard')) {
                throw new Error(`Tab 1 Admin login failed: status ${resTab1Login.statusCode}, location: ${resTab1Login.location}`);
            }
            const sharedBrowserCookie = resTab1Login.cookie;
            console.log("  PASS: Tab 1 authenticated as Admin. Shared browser cookie obtained.");

            // STEP 2: In the SAME browser (same cookie), Tab 2 visits /login
            console.log("\nStep 2: Browser Tab 2 visiting /login (same browser cookie)...");
            const resTab2LoginPage = await request(
                { path: '/login?tab_id=tab_student_002', method: 'GET' },
                null,
                sharedBrowserCookie
            );
            if (resTab2LoginPage.statusCode !== 200 || !resTab2LoginPage.body.includes('Sign In')) {
                throw new Error(`Tab 2 failed to open login page: status ${resTab2LoginPage.statusCode}`);
            }
            console.log("  PASS: Tab 2 successfully opened fresh Login page without being redirected to Admin!");

            // STEP 3: Tab 2 logs in as Student in the same browser
            console.log("\nStep 3: Browser Tab 2 logging in as Student (STU101 / student123)...");
            const resTab2Login = await request(
                { path: '/login', method: 'POST' },
                'user_id=STU101&password=student123&tab_id=tab_student_002',
                sharedBrowserCookie
            );
            if (resTab2Login.statusCode !== 302 || !resTab2Login.location.includes('/student/dashboard')) {
                throw new Error(`Tab 2 Student login failed: status ${resTab2Login.statusCode}, location: ${resTab2Login.location}`);
            }
            console.log("  PASS: Tab 2 authenticated as Student.");

            // STEP 4: In the SAME browser, Tab 3 logs in as Department
            console.log("\nStep 4: Browser Tab 3 logging in as Department (dept_electrical / dept123)...");
            const resTab3Login = await request(
                { path: '/login', method: 'POST' },
                'user_id=dept_electrical&password=dept123&tab_id=tab_dept_003',
                sharedBrowserCookie
            );
            if (resTab3Login.statusCode !== 302 || !resTab3Login.location.includes('/department/dashboard')) {
                throw new Error(`Tab 3 Department login failed: status ${resTab3Login.statusCode}, location: ${resTab3Login.location}`);
            }
            console.log("  PASS: Tab 3 authenticated as Electrical Department.");

            // STEP 5: Simultaneous Dashboard Verification
            console.log("\nStep 5: Verifying all 3 tabs simultaneously with the SAME browser cookie...");

            // Tab 1: Admin
            const tab1Dash = await request(
                { path: '/admin/dashboard?tab_id=tab_admin_001', method: 'GET' },
                null,
                sharedBrowserCookie
            );
            if (tab1Dash.statusCode !== 200 || !tab1Dash.body.includes('Executive Dashboard') || !tab1Dash.body.includes('Role: Admin')) {
                throw new Error("Tab 1 did not render Admin Executive Dashboard!");
            }
            console.log("  PASS: Tab 1 loaded Admin Executive Dashboard (Role: Admin).");

            // Tab 2: Student
            const tab2Dash = await request(
                { path: '/student/dashboard?tab_id=tab_student_002', method: 'GET' },
                null,
                sharedBrowserCookie
            );
            if (tab2Dash.statusCode !== 200 || !tab2Dash.body.includes('Student Dashboard') || !tab2Dash.body.includes('STU101')) {
                throw new Error("Tab 2 did not render Student Dashboard!");
            }
            console.log("  PASS: Tab 2 loaded Student Dashboard (Student ID: STU101).");

            // Tab 3: Department
            const tab3Dash = await request(
                { path: '/department/dashboard?tab_id=tab_dept_003', method: 'GET' },
                null,
                sharedBrowserCookie
            );
            if (tab3Dash.statusCode !== 200 || !tab3Dash.body.includes('Electrical Department') || !tab3Dash.body.includes('Dept: Electrical')) {
                throw new Error("Tab 3 did not render Department Dashboard!");
            }
            console.log("  PASS: Tab 3 loaded Electrical Department Portal (Dept: Electrical).");

            // STEP 6: Cross-Tab Security Enforcement
            console.log("\nStep 6: Testing cross-tab authorization enforcement...");

            // Student tab trying to access Admin route
            const unauthorizedAdminAccess = await request(
                { path: '/admin/dashboard?tab_id=tab_student_002', method: 'GET' },
                null,
                sharedBrowserCookie
            );
            if (unauthorizedAdminAccess.statusCode !== 302 || !unauthorizedAdminAccess.location.includes('/student/dashboard')) {
                throw new Error(`Student tab was not redirected away from Admin route: status ${unauthorizedAdminAccess.statusCode}`);
            }
            console.log("  PASS: Tab 2 (Student) blocked from Admin route and redirected to /student/dashboard.");

            // Department tab trying to access Student route
            const unauthorizedStudentAccess = await request(
                { path: '/student/dashboard?tab_id=tab_dept_003', method: 'GET' },
                null,
                sharedBrowserCookie
            );
            if (unauthorizedStudentAccess.statusCode !== 302 || !unauthorizedStudentAccess.location.includes('/department/dashboard')) {
                throw new Error(`Department tab was not redirected away from Student route: status ${unauthorizedStudentAccess.statusCode}`);
            }
            console.log("  PASS: Tab 3 (Department) blocked from Student route and redirected to /department/dashboard.");

            // STEP 7: Route-Prefix Resilience (no tab_id in URL)
            console.log("\nStep 7: Testing direct route-prefix navigation (URL without tab_id)...");
            const directAdmin = await request({ path: '/admin/dashboard', method: 'GET' }, null, sharedBrowserCookie);
            const directStudent = await request({ path: '/student/dashboard', method: 'GET' }, null, sharedBrowserCookie);
            const directDept = await request({ path: '/department/dashboard', method: 'GET' }, null, sharedBrowserCookie);

            if (directAdmin.statusCode !== 200 || !directAdmin.body.includes('Executive Dashboard')) {
                throw new Error("Direct route-prefix Admin access failed.");
            }
            if (directStudent.statusCode !== 200 || !directStudent.body.includes('Student Dashboard')) {
                throw new Error("Direct route-prefix Student access failed.");
            }
            if (directDept.statusCode !== 200 || !directDept.body.includes('Electrical Department')) {
                throw new Error("Direct route-prefix Department access failed.");
            }
            console.log("  PASS: Direct route navigation correctly matches respective active role sessions.");

            // STEP 8: Independent Tab Logout
            console.log("\nStep 8: Testing independent tab logout...");
            const logoutTab1 = await request(
                { path: '/logout?tab_id=tab_admin_001&role=Admin', method: 'GET' },
                null,
                sharedBrowserCookie
            );
            if (logoutTab1.statusCode !== 302) {
                throw new Error("Tab 1 logout did not redirect.");
            }
            console.log("  PASS: Tab 1 (Admin) signed out.");

            // Verify Tab 2 (Student) is STILL logged in and healthy
            const tab2AfterAdminLogout = await request(
                { path: '/student/dashboard?tab_id=tab_student_002', method: 'GET' },
                null,
                sharedBrowserCookie
            );
            if (tab2AfterAdminLogout.statusCode !== 200 || !tab2AfterAdminLogout.body.includes('Student Dashboard')) {
                throw new Error("Tab 2 (Student) was unintentionally logged out when Tab 1 signed out!");
            }
            console.log("  PASS: Tab 2 (Student) remains fully authenticated and unaffected.");

            // Verify Tab 3 (Department) is STILL logged in and healthy
            const tab3AfterAdminLogout = await request(
                { path: '/department/dashboard?tab_id=tab_dept_003', method: 'GET' },
                null,
                sharedBrowserCookie
            );
            if (tab3AfterAdminLogout.statusCode !== 200 || !tab3AfterAdminLogout.body.includes('Electrical Department')) {
                throw new Error("Tab 3 (Department) was unintentionally logged out when Tab 1 signed out!");
            }
            console.log("  PASS: Tab 3 (Department) remains fully authenticated and unaffected.");

            console.log('\n======================================================');
            console.log('MULTI-TAB SESSION ISOLATION FULLY VERIFIED (100% PASS)');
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
