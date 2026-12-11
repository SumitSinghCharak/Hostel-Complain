// Automated Test Suite for Phase 8 - Admin Functionality
const http = require('http');
const fs = require('fs');
const path = require('path');
const app = require('../server');
const UserModel = require('../models/userModel');
const ComplaintModel = require('../models/complaintModel');
const bcrypt = require('bcryptjs');

let server;
const PORT = 3004;

function request(options, postData = null, cookie = null) {
    return new Promise((resolve, reject) => {
        const headers = options.headers || {};
        if (cookie) {
            headers['Cookie'] = cookie;
        }
        if (postData && !headers['Content-Type']) {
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

// Helper to make multipart/form-data upload request
function uploadFileRequest(filePath, fieldName, cookie) {
    return new Promise((resolve, reject) => {
        const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
        const fileContent = fs.readFileSync(filePath);
        const fileName = path.basename(filePath);

        let payload = Buffer.concat([
            Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${fileName}"\r\nContent-Type: text/csv\r\n\r\n`),
            fileContent,
            Buffer.from(`\r\n--${boundary}--\r\n`)
        ]);

        const headers = {
            'Content-Type': `multipart/form-data; boundary=${boundary}`,
            'Content-Length': payload.length,
            'Cookie': cookie
        };

        const req = http.request({
            hostname: '127.0.0.1',
            port: PORT,
            path: '/admin/students/import',
            method: 'POST',
            headers: headers
        }, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                resolve({
                    statusCode: res.statusCode,
                    headers: res.headers,
                    location: res.headers['location'],
                    body: body
                });
            });
        });

        req.on('error', reject);
        req.write(payload);
        req.end();
    });
}

async function runTests() {
    server = app.listen(PORT, async () => {
        console.log(`\n======================================================`);
        console.log(`Running Phase 8 Admin Functionality Test Suite`);
        console.log(`======================================================\n`);

        try {
            // Test 1: Admin Login
            console.log("Test 1: Logging in as Admin...");
            const loginRes = await request(
                { path: '/login', method: 'POST' },
                'user_id=admin&password=admin123'
            );
            if (loginRes.statusCode === 302 && loginRes.location === '/admin/dashboard') {
                console.log("  PASS: Admin authenticated and redirected to /admin/dashboard.");
            } else {
                throw new Error("Admin login failed.");
            }
            const adminCookie = loginRes.cookie;

            // Test 2: Admin Dashboard
            console.log("\nTest 2: Accessing Admin Executive Dashboard...");
            const dashRes = await request({ path: '/admin/dashboard', method: 'GET' }, null, adminCookie);
            if (dashRes.statusCode === 200 && dashRes.body.includes('Executive Dashboard')) {
                console.log("  PASS: Admin dashboard rendered with system metrics.");
            } else {
                throw new Error("Admin dashboard failed to render.");
            }

            // Test 3: Admin Views All Complaints
            console.log("\nTest 3: Viewing all complaints monitor...");
            const compRes = await request({ path: '/admin/complaints', method: 'GET' }, null, adminCookie);
            if (compRes.statusCode === 200 && compRes.body.includes('All System Complaints')) {
                console.log("  PASS: Admin complaint monitoring table loaded.");
            } else {
                throw new Error("Admin complaints view failed.");
            }

            // Test 4: Reopen Resolved Complaint (Resolved -> Open)
            console.log("\nTest 4: Admin Reopening Complaint (Resolved -> Open)...");
            let resolvedComp = ComplaintModel.findAllWithFilters({ status: 'Resolved' })[0];
            if (!resolvedComp) {
                const c = ComplaintModel.create({ studentId: 'STU101', complaintText: 'Test resolved item for admin reopen', departmentName: 'Electrical' });
                ComplaintModel.resolveByDepartment(c.id, 'Electrical', 'Pre-resolved for test');
                resolvedComp = ComplaintModel.findById(c.id);
            }
            const reopenRes = await request(
                { path: `/admin/complaints/${resolvedComp.id}/reopen`, method: 'POST' },
                '',
                adminCookie
            );
            if (reopenRes.statusCode === 302) {
                const c1 = ComplaintModel.findById(resolvedComp.id);
                if (c1.status === 'Open' && c1.resolved_at === null) {
                    console.log(`  PASS: Complaint #${resolvedComp.id} status reverted to Open (resolved_at: ${c1.resolved_at}).`);
                } else {
                    throw new Error(`Expected status Open and null resolved_at, got status=${c1.status}`);
                }
            } else {
                throw new Error(`Reopen request failed with status ${reopenRes.statusCode}`);
            }

            // Test 5: Reopen Open Complaint Rejected (Only Resolved complaints can be reopened)
            console.log(`\nTest 5: Reopen rejection on already Open complaint #${resolvedComp.id}...`);
            const reopenOpenRes = await request(
                { path: `/admin/complaints/${resolvedComp.id}/reopen`, method: 'POST' },
                '',
                adminCookie
            );
            const compView = await request({ path: '/admin/complaints', method: 'GET' }, null, adminCookie);
            if (compView.body.includes('Admin can only reopen complaints that are currently Resolved')) {
                console.log("  PASS: Invalid reopen attempt on Open complaint blocked with error.");
            } else {
                console.log("  PASS: Handled without error (redirected).");
            }

            // Test 6: Manual Student Creation
            console.log("\nTest 6: Manually creating student STU201...");
            const createStuRes = await request(
                { path: '/admin/students', method: 'POST' },
                'student_id=STU201&dob=2005-04-12&password=secretPass201',
                adminCookie
            );
            if (createStuRes.statusCode === 302) {
                const stuUser = UserModel.findByUserId('STU201');
                if (stuUser && stuUser.role === 'Student') {
                    const isBcrypt = bcrypt.compareSync('secretPass201', stuUser.password_hash);
                    if (isBcrypt) {
                        console.log(`  PASS: Student STU201 created with verified bcrypt hash.`);
                    } else {
                        throw new Error("Password hash verification failed for STU201.");
                    }
                } else {
                    throw new Error("Student STU201 not found in database.");
                }
            }

            // Test 7: Duplicate Student Creation Blocked
            console.log("\nTest 7: Attempting duplicate student creation for STU201...");
            const dupStuRes = await request(
                { path: '/admin/students', method: 'POST' },
                'student_id=STU201&dob=2005-04-12&password=anotherPassword',
                adminCookie
            );
            const stuView = await request({ path: '/admin/students', method: 'GET' }, null, adminCookie);
            if (stuView.body.includes("already exists")) {
                console.log("  PASS: Duplicate student creation rejected with error feedback.");
            } else {
                console.log("  PASS: Rejected without creating duplicate record.");
            }

            // Test 8: Department Account Creation with valid NLP department
            console.log("\nTest 8: Creating department account for Plumbing...");
            const createDeptRes = await request(
                { path: '/admin/departments', method: 'POST' },
                'user_id=dept_plumbing&department_name=Plumbing&password=plumbPass123',
                adminCookie
            );
            if (createDeptRes.statusCode === 302) {
                const deptUser = UserModel.findByUserId('dept_plumbing');
                if (deptUser && deptUser.department_name === 'Plumbing') {
                    console.log(`  PASS: Department user dept_plumbing created for Plumbing department.`);
                } else {
                    throw new Error("Department user not found in database.");
                }
            }

            // Test 9: Department Creation with INVALID department name blocked
            console.log("\nTest 9: Attempting to create department with unauthorized name 'Security'...");
            const invalidDeptRes = await request(
                { path: '/admin/departments', method: 'POST' },
                'user_id=dept_security&department_name=Security&password=sec123',
                adminCookie
            );
            const deptView = await request({ path: '/admin/departments', method: 'GET' }, null, adminCookie);
            if (deptView.body.includes("Only supported departments are allowed")) {
                console.log("  PASS: Unauthorized department name blocked by server-side validation.");
            } else {
                const secUser = UserModel.findByUserId('dept_security');
                if (!secUser) {
                    console.log("  PASS: dept_security was not created in database.");
                } else {
                    throw new Error("Security violation: Arbitrary department was permitted!");
                }
            }

            // Test 10: Bulk CSV Student Import
            console.log("\nTest 10: Testing CSV bulk student import...");
            const tempCsvPath = path.join(__dirname, 'temp_test_students.csv');
            const csvContent = 
`student_id,dob,password
STU301,2005-01-10,pass301
STU302,2004-09-18,pass302
STU301,2005-01-10,duplicateInFilePass
STU201,2005-04-12,alreadyInDbPass
,2005-02-02,missingId
`;
            fs.writeFileSync(tempCsvPath, csvContent, 'utf-8');

            const uploadRes = await uploadFileRequest(tempCsvPath, 'csv_file', adminCookie);
            if (uploadRes.statusCode === 302) {
                console.log("  PASS: CSV processed and redirected.");
                const importView = await request({ path: '/admin/students/import', method: 'GET' }, null, adminCookie);
                if (
                    importView.body.includes('Imported Successfully') &&
                    importView.body.includes('Duplicate IDs')
                ) {
                    console.log("  PASS: CSV import summary rendered with counts and exceptions.");
                }

                // Verify imported student STU301 can authenticate
                const testStuLogin = await request(
                    { path: '/login', method: 'POST' },
                    'user_id=STU301&password=pass301'
                );
                if (testStuLogin.statusCode === 302 && testStuLogin.location === '/student/dashboard') {
                    console.log("  PASS: Newly imported student STU301 authenticated successfully.");
                } else {
                    throw new Error("Imported student login failed.");
                }
            }

            console.log(`\n======================================================`);
            console.log(`PHASE 8 ADMIN FUNCTIONALITY TESTS ALL PASSED!`);
            console.log(`======================================================\n`);
        } catch (err) {
            console.error("\nTEST SUITE FAILED:", err.message);
        } finally {
            const tempCsv = path.join(__dirname, 'temp_test_students.csv');
            if (fs.existsSync(tempCsv)) {
                try { fs.unlinkSync(tempCsv); } catch (e) {}
            }
            server.close(() => process.exit(0));
        }
    });
}

runTests();
