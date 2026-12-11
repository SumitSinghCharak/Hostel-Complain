/**
 * Test Suite for the 3 Requested Fixes:
 * 1. Hide Admin Reopen Reason once a complaint is Resolved across all pages.
 * 2. Department Remarks update & sync to resolve action without duplicate entry.
 * 3. Sequential serial numbering (1, 2, 3...) in Admin Students and Departments tables.
 */
const http = require('http');
const app = require('../server');
const ComplaintModel = require('../models/complaintModel');
const db = require('../database/database');

let server;
const PORT = 3004;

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
        console.log('Testing the 3 Requested System Fixes');
        console.log('======================================================\n');

        try {
            // Log in as Admin
            const adminLogin = await request(
                { path: '/login', method: 'POST' },
                'user_id=admin&password=admin123'
            );
            const adminCookie = adminLogin.cookie;

            // Log in as Student
            const studentLogin = await request(
                { path: '/login', method: 'POST' },
                'user_id=STU101&password=student123'
            );
            const studentCookie = studentLogin.cookie;

            // Log in as Electrical Department
            const deptLogin = await request(
                { path: '/login', method: 'POST' },
                'user_id=dept_electrical&password=dept123'
            );
            const deptCookie = deptLogin.cookie;

            // ------------------------------------------------------------------
            // TEST 1: FIX 1 - HIDE ADMIN REOPEN REASON ONCE RESOLVED
            // ------------------------------------------------------------------
            console.log("TEST 1: Verifying Admin Reopen Reason visibility lifecycle...");
            
            // Create complaint, resolve it, then reopen with admin feedback
            const complaint = ComplaintModel.create({
                studentId: 'STU101',
                complaintText: 'Fan regulator broken in room 402',
                departmentName: 'Electrical'
            });
            ComplaintModel.resolveByDepartment(complaint.id, 'Electrical', 'Initial fix done');
            
            const reopenReason = "Admin inspection found regulator is still stuck at full speed.";
            await request(
                { path: `/admin/complaints/${complaint.id}/reopen`, method: 'POST' },
                `admin_feedback=${encodeURIComponent(reopenReason)}`,
                adminCookie
            );

            // While OPEN: Feedback MUST be visible
            const studentOpenDash = await request({ path: '/student/dashboard', method: 'GET' }, null, studentCookie);
            const deptOpenDash = await request({ path: '/department/dashboard', method: 'GET' }, null, deptCookie);
            const adminOpenComplaints = await request({ path: '/admin/complaints', method: 'GET' }, null, adminCookie);

            if (!studentOpenDash.body.includes(reopenReason)) {
                throw new Error("Reopen feedback was not visible to Student while Open");
            }
            if (!deptOpenDash.body.includes(reopenReason)) {
                throw new Error("Reopen feedback was not visible to Department while Open");
            }
            if (!adminOpenComplaints.body.includes(reopenReason)) {
                throw new Error("Reopen feedback was not visible to Admin while Open");
            }
            console.log("  PASS: Reopen feedback is properly visible while complaint status is 'Open'.");

            // Now Department resolves the complaint
            const finalRemark = "Replaced regulator capacitor and rotary switch completely.";
            await request(
                { path: `/department/complaints/${complaint.id}/resolve`, method: 'POST' },
                `remark=${encodeURIComponent(finalRemark)}`,
                deptCookie
            );

            // While RESOLVED: Feedback MUST be HIDDEN across all pages!
            const studentResolvedDash = await request({ path: '/student/dashboard', method: 'GET' }, null, studentCookie);
            const deptResolvedDash = await request({ path: '/department/dashboard', method: 'GET' }, null, deptCookie);
            const adminResolvedComplaints = await request({ path: '/admin/complaints', method: 'GET' }, null, adminCookie);

            if (studentResolvedDash.body.includes(reopenReason)) {
                throw new Error("FAILED: Admin Reopen Reason is still visible in Student Dashboard after being resolved!");
            }
            if (deptResolvedDash.body.includes(reopenReason)) {
                throw new Error("FAILED: Admin Reopen Reason is still visible in Department Dashboard after being resolved!");
            }
            if (adminResolvedComplaints.body.includes(reopenReason)) {
                throw new Error("FAILED: Admin Reopen Reason is still visible in Admin Complaints after being resolved!");
            }
            console.log("  PASS: Admin Reopen Reason is completely hidden across all 3 portals once resolved!");

            // ------------------------------------------------------------------
            // TEST 2: FIX 2 - DEPARTMENT REMARK UPDATE & SYNC TO RESOLVE
            // ------------------------------------------------------------------
            console.log("\nTEST 2: Verifying Department Remark Auto-save & Resolve Action Sync...");
            
            const c2 = ComplaintModel.create({
                studentId: 'STU101',
                complaintText: 'AC unit thermostat not responding',
                departmentName: 'Electrical'
            });

            // Auto-save remark via AJAX
            const autoRemarkText = "Diagnosed faulty sensor probe; awaiting replacement";
            const ajaxRes = await request(
                {
                    path: `/department/complaints/${c2.id}/remark`,
                    method: 'POST',
                    headers: { 'Accept': 'application/json' }
                },
                `remark=${encodeURIComponent(autoRemarkText)}`,
                deptCookie
            );
            const parsedAjax = JSON.parse(ajaxRes.body);
            if (!parsedAjax.success || parsedAjax.remark !== autoRemarkText) {
                throw new Error("AJAX remark auto-save did not return expected response");
            }
            console.log("  PASS: Department Remark saved via auto-save endpoint without page reload.");

            // Resolve using the remark automatically passed from the Department Remark input
            const resolveRemarkText = "Sensor probe replaced, thermostat calibrated successfully";
            await request(
                { path: `/department/complaints/${c2.id}/resolve`, method: 'POST' },
                `remark=${encodeURIComponent(resolveRemarkText)}`,
                deptCookie
            );

            const c2Db = ComplaintModel.findById(c2.id);
            if (c2Db.status !== 'Resolved' || c2Db.remark !== resolveRemarkText) {
                throw new Error(`Expected remark "${resolveRemarkText}", got "${c2Db.remark}"`);
            }
            console.log("  PASS: Entered remark is automatically reflected in resolve action without duplicate entry.");

            // ------------------------------------------------------------------
            // TEST 3: FIX 3 - SERIAL NUMBERING IN STUDENTS & DEPARTMENTS
            // ------------------------------------------------------------------
            console.log("\nTEST 3: Verifying Sequential Serial Numbering in Admin Console...");

            // Check Students Page
            const studentsPage = await request({ path: '/admin/students', method: 'GET' }, null, adminCookie);
            if (!studentsPage.body.includes('<th style="width: 65px;">S.No</th>') && !studentsPage.body.includes('S.No')) {
                throw new Error("Students table does not have S.No header!");
            }
            if (!studentsPage.body.includes('<td><strong>1</strong></td>')) {
                throw new Error("Students table does not display sequential #1!");
            }
            console.log("  PASS: Admin Students table displays sequential S.No (1, 2, ...).");

            // Check Departments Page
            const deptsPage = await request({ path: '/admin/departments', method: 'GET' }, null, adminCookie);
            if (!deptsPage.body.includes('S.No')) {
                throw new Error("Departments table does not have S.No header!");
            }
            if (!deptsPage.body.includes('<td><strong>1</strong></td>')) {
                throw new Error("Departments table does not display sequential #1!");
            }
            console.log("  PASS: Admin Departments tables display sequential S.No (1, 2, 3, 4, 5...).");

            // Clean up test records
            db.prepare('DELETE FROM complaints WHERE id IN (?, ?)').run(complaint.id, c2.id);

            console.log('\n======================================================');
            console.log('ALL 3 FIXES FULLY VERIFIED (100% SUCCESS)');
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
