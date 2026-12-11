const ejs = require('ejs');
const path = require('path');

const views = [
    {
        file: 'admin/complaints.ejs',
        data: {
            title: 'Test Complaints',
            user: { username: 'admin', role: 'Admin' },
            complaints: [
                { id: 1, student_id: 'STU101', complaint_text: "Student's fan has broken & sparking", department_name: 'Electrical', status: 'Resolved', remark: "Fixed it yesterday", created_at: '2026-10-10 10:00:00', resolved_at: '2026-10-10 12:00:00' },
                { id: 2, student_id: 'STU102', complaint_text: 'Tap leaking "badly"', department_name: 'Plumbing', status: 'Open', remark: null, created_at: '2026-10-10 11:00:00', resolved_at: null }
            ],
            allowedDepartments: ['Electrical', 'Plumbing', 'Cleaning', 'Internet', 'Maintenance'],
            currentDept: 'All',
            currentStatus: 'All',
            searchQuery: '',
            error: null,
            success: null
        }
    },
    {
        file: 'admin/csv_import.ejs',
        data: {
            title: 'Test CSV Import',
            user: { username: 'admin', role: 'Admin' },
            error: null,
            success: null,
            importSummary: { totalRows: 5, successCount: 5, skippedCount: 0, duplicateCount: 0, invalidCount: 0, errors: [] }
        }
    },
    {
        file: 'admin/csv_import.ejs',
        data: {
            title: 'Test CSV Import (Null summary)',
            user: { username: 'admin', role: 'Admin' },
            error: 'Sample error message',
            success: null,
            importSummary: null
        }
    },
    {
        file: 'admin/dashboard.ejs',
        data: {
            title: 'Test Dashboard',
            user: { username: 'admin', role: 'Admin' },
            stats: { totalComplaints: 2, openComplaints: 1, resolvedComplaints: 1, totalStudents: 10, totalDepartments: 5 },
            recentComplaints: [
                { id: 1, student_id: 'STU101', complaint_text: "Student's fan has broken", department_name: 'Electrical', status: 'Resolved', created_at: '2026-10-10 10:00:00' }
            ],
            recentStudents: [
                { user_id: 'STU101', student_id: 'STU101', created_at: '2026-10-10' }
            ],
            error: null,
            success: null
        }
    },
    {
        file: 'student/dashboard.ejs',
        data: {
            title: 'Test Student Dashboard',
            user: { username: 'STU101', studentId: 'STU101' },
            stats: { total: 1, open: 1, resolved: 0 },
            complaints: [
                { id: 1, student_id: 'STU101', complaint_text: "Student's fan is broken", department_name: 'Electrical', status: 'Open', remark: null, created_at: '2026-10-10 10:00:00' }
            ],
            error: null,
            success: null
        }
    },
    {
        file: 'department/dashboard.ejs',
        data: {
            title: 'Test Department Dashboard',
            user: { username: 'dept_electrical', departmentName: 'Electrical' },
            stats: { total: 1, open: 1, resolved: 0 },
            complaints: [
                { id: 1, student_id: 'STU101', complaint_text: "Student's fan is broken", department_name: 'Electrical', status: 'Open', remark: "Will inspect today", created_at: '2026-10-10 10:00:00', resolved_at: null }
            ],
            currentStatus: 'All',
            searchQuery: '',
            error: null,
            success: null
        }
    },
    {
        file: 'admin/departments.ejs',
        data: {
            title: 'Test Department Management',
            user: { username: 'admin', role: 'Admin' },
            departments: [
                { id: 1, user_id: 'dept_electrical', department_name: 'Electrical', role: 'Department', created_at: '2026-10-10 10:00:00' }
            ],
            departmentList: [
                { id: 1, name: 'Electrical', is_nlp_routed: 1, account_count: 1, complaint_count: 5, created_at: '2026-10-10 10:00:00' },
                { id: 2, name: 'Carpentry', is_nlp_routed: 0, account_count: 0, complaint_count: 0, created_at: '2026-10-10 11:00:00' }
            ],
            allowedDepartments: ['Carpentry', 'Electrical', 'Plumbing', 'Cleaning', 'Internet', 'Maintenance'],
            supportedNlpCategories: ['Carpentry', 'Electrical', 'Plumbing', 'Cleaning', 'Internet', 'Maintenance'],
            error: null,
            success: null
        }
    }
];

let failed = 0;
views.forEach(v => {
    const fullPath = path.join(__dirname, '../views', v.file);
    try {
        ejs.renderFile(fullPath, v.data, (err, str) => {
            if (err) {
                console.error('FAIL in ' + v.file + ':', err);
                failed++;
            } else {
                console.log('PASS: ' + v.file);
                // Check for single quote issues in output:
                if (str.includes("openReopenModal('1', 'Student's")) {
                    console.error('CRITICAL BUG DETECTED in ' + v.file + ': unescaped single quote in openReopenModal onclick!');
                }
                if (str.includes("openResolveModal('1', 'Student's")) {
                    console.error('CRITICAL BUG DETECTED in ' + v.file + ': unescaped single quote in openResolveModal onclick!');
                }
            }
        });
    } catch (e) {
        console.error('EXCEPTION in ' + v.file + ':', e);
        failed++;
    }
});

setTimeout(() => {
    if (failed > 0) process.exit(1);
    else console.log('\nAll view render tests completed.');
}, 500);
