// Automated Test Suite for Phase 6 - Student Functionality & NLP Integration
const http = require('http');
const app = require('../server');
const aiService = require('../services/aiService');
const ComplaintModel = require('../models/complaintModel');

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
        console.log(`\n======================================================`);
        console.log(`Running Phase 6 Student Functionality & NLP Test Suite`);
        console.log(`======================================================\n`);

        try {
            // Test 1: Verify Flask AI Health Check
            console.log("Test 1: Verifying Python Flask NLP API health...");
            const isHealthy = await aiService.checkHealth();
            if (isHealthy) {
                console.log("  PASS: Flask NLP service is healthy and online.");
            } else {
                throw new Error("Flask NLP service is offline.");
            }

            // Test 2: Test Direct Classification via aiService
            console.log("\nTest 2: Testing direct NLP classification calls to Flask...");
            const sample1 = "The fan in my room is not working";
            const dept1 = await aiService.classifyComplaint(sample1);
            console.log(`  Sample: "${sample1}" => Predicted: [${dept1}]`);
            if (dept1 === 'Electrical') {
                console.log("  PASS: Correctly classified as Electrical.");
            } else {
                throw new Error(`Expected Electrical, got ${dept1}`);
            }

            const sample2 = "Bathroom water problem no supply and tap leaking";
            const dept2 = await aiService.classifyComplaint(sample2);
            console.log(`  Sample: "${sample2}" => Predicted: [${dept2}]`);
            if (dept2 === 'Plumbing') {
                console.log("  PASS: Correctly classified as Plumbing.");
            } else {
                throw new Error(`Expected Plumbing, got ${dept2}`);
            }

            // Test 3: Student Login
            console.log("\nTest 3: Logging in as Student STU101...");
            const loginRes = await request(
                { path: '/login', method: 'POST' },
                'user_id=STU101&password=student123'
            );
            if (loginRes.statusCode === 302 && loginRes.location === '/student/dashboard') {
                console.log("  PASS: Student authenticated successfully.");
            } else {
                throw new Error("Student authentication failed.");
            }
            const studentCookie = loginRes.cookie;

            // Test 4: View Student Dashboard
            console.log("\nTest 4: Accessing Student Dashboard...");
            const dashRes = await request({ path: '/student/dashboard', method: 'GET' }, null, studentCookie);
            if (dashRes.statusCode === 200 && dashRes.body.includes('Student Dashboard')) {
                console.log("  PASS: Student dashboard loaded successfully.");
            } else {
                throw new Error("Failed to load Student Dashboard.");
            }

            // Test 5: Submit Complaint 1 via web form
            console.log("\nTest 5: Submitting Complaint 1 via POST /student/complaints...");
            const submitRes1 = await request(
                { path: '/student/complaints', method: 'POST' },
                `complaint_text=${encodeURIComponent('The fan in my room is not working')}`,
                studentCookie
            );
            if (submitRes1.statusCode === 302 && submitRes1.location === '/student/dashboard') {
                console.log("  PASS: Complaint submitted and redirected to dashboard.");
            } else {
                throw new Error(`Submission failed with status ${submitRes1.statusCode}`);
            }

            // Test 6: Verify Complaint in Database
            console.log("\nTest 6: Verifying complaint recorded in database with predicted department...");
            const studentComplaints = ComplaintModel.findByStudentId('STU101');
            const latest = studentComplaints[0];
            if (latest && latest.department_name === 'Electrical' && latest.status === 'Open') {
                console.log(`  PASS: Database contains complaint #${latest.id}:`);
                console.log(`        Text: "${latest.complaint_text}"`);
                console.log(`        Department: ${latest.department_name}`);
                console.log(`        Status: ${latest.status}`);
            } else {
                throw new Error("Complaint not found or department incorrect in database.");
            }

            // Test 7: Submit Complaint 2 via web form
            console.log("\nTest 7: Submitting Complaint 2 (Plumbing)...");
            const submitRes2 = await request(
                { path: '/student/complaints', method: 'POST' },
                `complaint_text=${encodeURIComponent('Washbasin pipe is broken and water leaking')}`,
                studentCookie
            );
            if (submitRes2.statusCode === 302) {
                console.log("  PASS: Second complaint submitted successfully.");
            }

            // Test 8: Verify Dashboard Reflects Both Complaints & Statistics
            console.log("\nTest 8: Verifying Dashboard reflects complaints and statistics...");
            const updatedDash = await request({ path: '/student/dashboard', method: 'GET' }, null, studentCookie);
            if (
                updatedDash.body.includes('Electrical') &&
                updatedDash.body.includes('Plumbing') &&
                updatedDash.body.includes('The fan in my room is not working')
            ) {
                console.log("  PASS: Dashboard successfully displays both complaints with predicted departments.");
            } else {
                throw new Error("Dashboard does not reflect submitted complaints properly.");
            }

            // Test 9: Unauthenticated submission blocked
            console.log("\nTest 9: Verifying unauthenticated user cannot submit complaints...");
            const unauthSubmit = await request(
                { path: '/student/complaints', method: 'POST' },
                `complaint_text=${encodeURIComponent('Unauthorized complaint test')}`
            );
            if (unauthSubmit.statusCode === 302 && unauthSubmit.location === '/login') {
                console.log("  PASS: Unauthenticated user blocked and redirected to /login.");
            } else {
                throw new Error("Unauthenticated user was not redirected.");
            }

            console.log(`\n======================================================`);
            console.log(`PHASE 6 STUDENT & NLP INTEGRATION TESTS ALL PASSED!`);
            console.log(`======================================================\n`);
        } catch (err) {
            console.error("\nTEST SUITE FAILED:", err.message);
        } finally {
            server.close(() => process.exit(0));
        }
    });
}

runTests();
