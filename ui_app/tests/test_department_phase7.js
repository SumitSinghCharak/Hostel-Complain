// Automated Test Suite for Phase 7 - Department Functionality
const http = require('http');
const app = require('../server');
const ComplaintModel = require('../models/complaintModel');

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
        console.log(`\n======================================================`);
        console.log(`Running Phase 7 Department Functionality Test Suite`);
        console.log(`======================================================\n`);

        try {
            // Test 1: Department Login
            console.log("Test 1: Logging in as Electrical Department (dept_electrical)...");
            const loginRes = await request(
                { path: '/login', method: 'POST' },
                'user_id=dept_electrical&password=dept123'
            );
            if (loginRes.statusCode === 302 && loginRes.location === '/department/dashboard') {
                console.log("  PASS: Department user authenticated and redirected to /department/dashboard.");
            } else {
                throw new Error("Department login failed.");
            }
            const deptCookie = loginRes.cookie;

            // Test 2: Department Dashboard loads assigned complaints
            console.log("\nTest 2: Accessing Department Dashboard...");
            const dashRes = await request({ path: '/department/dashboard', method: 'GET' }, null, deptCookie);
            if (dashRes.statusCode === 200 && dashRes.body.includes('Electrical Department')) {
                console.log("  PASS: Electrical Department dashboard rendered.");
            } else {
                throw new Error("Department dashboard failed to render.");
            }

            // Ensure Electrical and Plumbing complaints exist
            let elecComp = ComplaintModel.findByDepartment('Electrical')[0];
            if (!elecComp) {
                elecComp = ComplaintModel.create({
                    studentId: 'STU101',
                    complaintText: 'The fan in my room is not working',
                    departmentName: 'Electrical'
                });
            }
            let plumbComp = ComplaintModel.findByDepartment('Plumbing')[0];
            if (!plumbComp) {
                plumbComp = ComplaintModel.create({
                    studentId: 'STU101',
                    complaintText: 'Washbasin pipe is broken and water leaking',
                    departmentName: 'Plumbing'
                });
            }

            // Test 3: Verify Cross-Department Isolation (Only Electrical visible, not Plumbing)
            console.log("\nTest 3: Verifying Department Isolation (cannot see other departments' complaints)...");
            const dashCheck = await request({ path: '/department/dashboard', method: 'GET' }, null, deptCookie);
            const hasElectrical = dashCheck.body.includes(elecComp.complaint_text);
            const hasPlumbing = dashCheck.body.includes(plumbComp.complaint_text);
            if (hasElectrical && !hasPlumbing) {
                console.log("  PASS: Only Electrical complaints are visible; Plumbing complaints are hidden.");
            } else {
                throw new Error(`Isolation breach: hasElectrical=${hasElectrical}, hasPlumbing=${hasPlumbing}`);
            }

            // Test 4: Add Remark to assigned complaint
            console.log(`\nTest 4: Adding remark to Electrical complaint #${elecComp.id}...`);
            const remarkRes = await request(
                { path: `/department/complaints/${elecComp.id}/remark`, method: 'POST' },
                `remark=${encodeURIComponent('Technician has been assigned to inspect the fan.')}`,
                deptCookie
            );
            if (remarkRes.statusCode === 302) {
                const c1 = ComplaintModel.findById(elecComp.id);
                if (c1 && c1.remark === 'Technician has been assigned to inspect the fan.') {
                    console.log(`  PASS: Remark successfully updated on complaint #${elecComp.id}: "${c1.remark}"`);
                } else {
                    throw new Error("Remark was not persisted in database.");
                }
            } else {
                throw new Error(`Remark submission failed with status ${remarkRes.statusCode}`);
            }

            // Test 5: Resolve the complaint (Open -> Resolved)
            console.log(`\nTest 5: Resolving complaint #${elecComp.id} (Open -> Resolved)...`);
            const resolveRes = await request(
                { path: `/department/complaints/${elecComp.id}/resolve`, method: 'POST' },
                `remark=${encodeURIComponent('Technician replaced capacitor. Fan working properly.')}`,
                deptCookie
            );
            if (resolveRes.statusCode === 302) {
                const c1Resolved = ComplaintModel.findById(elecComp.id);
                if (c1Resolved.status === 'Resolved' && c1Resolved.resolved_at !== null) {
                    console.log(`  PASS: Complaint #${elecComp.id} marked as Resolved at ${c1Resolved.resolved_at}`);
                    console.log(`        Final Remark: "${c1Resolved.remark}"`);
                } else {
                    throw new Error(`Complaint #${elecComp.id} status is ${c1Resolved.status}, expected Resolved.`);
                }
            } else {
                throw new Error(`Resolve failed with status ${resolveRes.statusCode}`);
            }

            // Test 6: Security - Department CANNOT resolve a complaint from another department
            console.log(`\nTest 6: Security Check: Electrical department attempting to resolve Plumbing complaint #${plumbComp.id}...`);
            const crossDeptRes = await request(
                { path: `/department/complaints/${plumbComp.id}/resolve`, method: 'POST' },
                `remark=${encodeURIComponent('Unauthorized resolution attempt')}`,
                deptCookie
            );
            const c2 = ComplaintModel.findById(plumbComp.id);
            if (c2.status === 'Open') {
                console.log("  PASS: Cross-department resolution rejected. Plumbing complaint remained Open.");
            } else {
                throw new Error("Security violation: Department was able to modify another department's complaint!");
            }

            // Test 7: Verify Student sees updated status and remarks
            console.log("\nTest 7: Verifying Student can view updated status and remark...");
            const studentLogin = await request(
                { path: '/login', method: 'POST' },
                'user_id=STU101&password=student123'
            );
            const studentCookie = studentLogin.cookie;
            const studentDash = await request({ path: '/student/dashboard', method: 'GET' }, null, studentCookie);
            if (
                studentDash.body.includes('Resolved') &&
                studentDash.body.includes('Technician replaced capacitor. Fan working properly.')
            ) {
                console.log("  PASS: Student UI displays updated 'Resolved' badge and department remark.");
            } else {
                throw new Error("Student UI does not show resolved status or remark.");
            }

            console.log(`\n======================================================`);
            console.log(`PHASE 7 DEPARTMENT TESTS ALL PASSED!`);
            console.log(`======================================================\n`);
        } catch (err) {
            console.error("\nTEST SUITE FAILED:", err.message);
        } finally {
            server.close(() => process.exit(0));
        }
    });
}

runTests();
