// Automated Test Suite for Dynamic Department Management
const http = require('http');
const app = require('../server');
const DepartmentModel = require('../models/departmentModel');
const UserModel = require('../models/userModel');
const bcrypt = require('bcryptjs');

let server;
const PORT = 3009;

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
        console.log(`Testing Dynamic Department Management & Model Validation`);
        console.log(`======================================================\n`);

        try {
            // Test 1: Verify Initial 5 Core Departments in Database
            console.log("Test 1: Verifying core departments exist in departments table...");
            const names = DepartmentModel.getAllNames();
            const coreExpected = ['Cleaning', 'Electrical', 'Internet', 'Maintenance', 'Plumbing'];
            const allPresent = coreExpected.every(c => names.includes(c));
            if (allPresent) {
                console.log(`  PASS: All 5 core departments loaded dynamically: ${names.join(', ')}`);
            } else {
                throw new Error(`Missing core departments. Found: ${names.join(', ')}`);
            }

            // Test 2: Admin Login
            console.log("\nTest 2: Logging in as Admin...");
            const loginRes = await request(
                { path: '/login', method: 'POST' },
                'user_id=admin&password=admin123'
            );
            if (loginRes.statusCode !== 302 || loginRes.location !== '/admin/dashboard') {
                throw new Error("Admin login failed.");
            }
            const adminCookie = loginRes.cookie;
            console.log("  PASS: Admin authenticated successfully.");

            // Test 3: Case-Insensitive Duplicate Prevention (lowercase 'electrical')
            console.log("\nTest 3: Testing duplicate prevention: Attempting to add 'electrical' (lowercase)...");
            const dupRes = await request(
                { path: '/admin/departments/new', method: 'POST' },
                'name=electrical',
                adminCookie
            );
            const deptViewAfterDup = await request({ path: '/admin/departments', method: 'GET' }, null, adminCookie);
            if (deptViewAfterDup.body.includes("already exists (department names are case-insensitive)")) {
                console.log("  PASS: Duplicate department 'electrical' blocked by case-insensitive check.");
            } else {
                throw new Error("Case-insensitive duplicate department was not blocked!");
            }

            // Test 4: Case-Insensitive Duplicate Prevention (uppercase 'PLUMBING')
            console.log("\nTest 4: Testing duplicate prevention: Attempting to add 'PLUMBING' (uppercase)...");
            await request(
                { path: '/admin/departments/new', method: 'POST' },
                'name=PLUMBING',
                adminCookie
            );
            const deptViewAfterDup2 = await request({ path: '/admin/departments', method: 'GET' }, null, adminCookie);
            if (deptViewAfterDup2.body.includes("already exists (department names are case-insensitive)")) {
                console.log("  PASS: Duplicate department 'PLUMBING' blocked by case-insensitive check.");
            } else {
                throw new Error("Uppercase duplicate department was not blocked!");
            }

            // Test 5: Adding New Dynamic Department (Carpentry) with credentials
            console.log("\nTest 5: Adding new dynamic department 'Carpentry' with credentials (dept_carpentry / carp123)...");
            // Clean up any previous test record if exists
            const existingCarp = DepartmentModel.findByName('Carpentry');
            if (existingCarp) {
                // Already created
                console.log("  Notice: 'Carpentry' already registered.");
            } else {
                const addRes = await request(
                    { path: '/admin/departments/new', method: 'POST' },
                    'name=Carpentry&user_id=dept_carpentry&password=carp123',
                    adminCookie
                );
                if (addRes.statusCode !== 302) {
                    throw new Error(`Add department failed with status ${addRes.statusCode}`);
                }
            }

            const carpDept = DepartmentModel.findByName('Carpentry');
            if (!carpDept) {
                throw new Error("Carpentry department was not found in database!");
            }
            console.log(`  PASS: Department '${carpDept.name}' (ID: ${carpDept.id}) saved in database.`);

            const carpUser = UserModel.findByUserId('dept_carpentry');
            if (!carpUser || carpUser.department_name !== 'Carpentry') {
                throw new Error("Department account dept_carpentry was not created in users table!");
            }
            console.log(`  PASS: Account '${carpUser.user_id}' provisioned for department '${carpUser.department_name}'.`);

            // Test 6: Verify Department list and Dropdown dynamically includes 'Carpentry'
            console.log("\nTest 6: Verifying 'Carpentry' appears in Admin dropdown and table...");
            const deptPage = await request({ path: '/admin/departments', method: 'GET' }, null, adminCookie);
            const hasOption = deptPage.body.includes('<option value="Carpentry">Carpentry</option>');
            const hasTableEntry = deptPage.body.includes('Carpentry</span>');
            if (hasOption && hasTableEntry) {
                console.log("  PASS: 'Carpentry' dynamically appears in Authorized Department dropdown & directory.");
            } else {
                throw new Error(`Dropdown or table missing Carpentry. hasOption=${hasOption}, hasTableEntry=${hasTableEntry}`);
            }

            // Test 7: Verify Complaints Monitor department filter dynamically includes 'Carpentry'
            console.log("\nTest 7: Verifying 'Carpentry' appears in Admin Complaints Monitor filter...");
            const compPage = await request({ path: '/admin/complaints', method: 'GET' }, null, adminCookie);
            if (compPage.body.includes('<option value="Carpentry"')) {
                console.log("  PASS: Complaints filter dropdown dynamically includes 'Carpentry'.");
            } else {
                throw new Error("Complaints filter did not dynamically include Carpentry.");
            }

            // Test 8: Newly Added Department can Log In
            console.log("\nTest 8: Authenticating as newly created department user (dept_carpentry)...");
            const deptLoginRes = await request(
                { path: '/login', method: 'POST' },
                'user_id=dept_carpentry&password=carp123'
            );
            if (deptLoginRes.statusCode === 302 && deptLoginRes.location === '/department/dashboard') {
                console.log("  PASS: dept_carpentry authenticated and redirected to /department/dashboard.");
            } else {
                throw new Error(`dept_carpentry login failed. Status=${deptLoginRes.statusCode}, Location=${deptLoginRes.location}`);
            }
            const carpCookie = deptLoginRes.cookie;

            // Test 9: Newly Added Department Dashboard Renders
            console.log("\nTest 9: Verifying Department Dashboard for Carpentry...");
            const carpDash = await request({ path: '/department/dashboard', method: 'GET' }, null, carpCookie);
            if (carpDash.statusCode === 200 && carpDash.body.includes('Carpentry Department') && carpDash.body.includes('Carpentry Unit')) {
                console.log("  PASS: Carpentry Department dashboard rendered cleanly.");
            } else {
                throw new Error("Carpentry dashboard failed to render properly.");
            }

            console.log(`\n======================================================`);
            console.log(`DYNAMIC DEPARTMENT MANAGEMENT VERIFIED 100% SUCCESSFULLY!`);
            console.log(`======================================================\n`);
        } catch (err) {
            console.error("\nTEST SUITE FAILED:", err);
            process.exit(1);
        } finally {
            server.close(() => process.exit(0));
        }
    });
}

runTests();
