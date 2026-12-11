const UserModel = require('../models/userModel');
const ComplaintModel = require('../models/complaintModel');
const DepartmentModel = require('../models/departmentModel');
const csvService = require('../services/csvService');
const aiService = require('../services/aiService');

exports.getDashboard = (req, res) => {
    const stats = ComplaintModel.getAdminStats();
    const allComplaints = ComplaintModel.findAllWithFilters();
    const recentComplaints = allComplaints.slice(0, 6);
    const recentStudents = UserModel.findAllStudents().slice(0, 5);

    const error = req.session.error || null;
    const success = req.session.success || null;
    req.session.error = null;
    req.session.success = null;

    res.render('admin/dashboard', {
        title: 'System Overview - Admin Console',
        user: {
            id: req.session.userId,
            username: req.session.userName,
            role: req.session.userRole
        },
        stats,
        recentComplaints,
        recentStudents,
        error,
        success
    });
};

exports.getComplaints = (req, res) => {
    const departmentFilter = req.query.department || 'All';
    const statusFilter = req.query.status || 'All';
    const searchQuery = req.query.search || '';

    const complaints = ComplaintModel.findAllWithFilters({
        department: departmentFilter,
        status: statusFilter,
        search: searchQuery
    });

    const allowedDepartments = DepartmentModel.getAllNames();

    const error = req.session.error || null;
    const success = req.session.success || null;
    req.session.error = null;
    req.session.success = null;

    res.render('admin/complaints', {
        title: 'Complaints Monitor - Admin Console',
        user: {
            id: req.session.userId,
            username: req.session.userName,
            role: req.session.userRole
        },
        complaints,
        allowedDepartments,
        currentDept: departmentFilter,
        currentStatus: statusFilter,
        searchQuery,
        error,
        success
    });
};

exports.reopenComplaint = (req, res) => {
    const { id } = req.params;
    const { admin_feedback } = req.body;
    const complaint = ComplaintModel.findById(id);

    if (!complaint) {
        req.session.error = "Complaint not found.";
        return res.redirect('/admin/complaints');
    }

    // Mandatory RBAC Rule: Admin can ONLY transition Resolved -> Open
    if (complaint.status !== 'Resolved') {
        req.session.error = "Invalid operation: Admin can only reopen complaints that are currently Resolved.";
        return res.redirect('/admin/complaints');
    }

    const trimmedFeedback = (admin_feedback && typeof admin_feedback === 'string') ? admin_feedback.trim() : null;
    const result = ComplaintModel.reopen(id, trimmedFeedback);
    if (result.changes > 0) {
        req.session.success = `Complaint #${id} has been reopened successfully (Status set to Open)${trimmedFeedback ? ' with your feedback recorded' : ''}.`;
    } else {
        req.session.error = "Could not reopen complaint. Please try again.";
    }

    res.redirect('/admin/complaints');
};

exports.getStudents = (req, res) => {
    const students = UserModel.findAllStudents();

    const error = req.session.error || null;
    const success = req.session.success || null;
    req.session.error = null;
    req.session.success = null;

    res.render('admin/students', {
        title: 'Student Management - Admin Console',
        user: {
            id: req.session.userId,
            username: req.session.userName,
            role: req.session.userRole
        },
        students,
        error,
        success
    });
};

exports.createStudent = (req, res) => {
    const { student_id, dob, password } = req.body;

    if (!student_id || !password) {
        req.session.error = "Student ID and Password are required.";
        return res.redirect('/admin/students');
    }

    const trimmedId = student_id.trim();

    const existing = UserModel.findByUserId(trimmedId);
    if (existing) {
        req.session.error = `Student ID '${trimmedId}' already exists.`;
        return res.redirect('/admin/students');
    }

    try {
        UserModel.createStudent({
            studentId: trimmedId,
            dob: dob ? dob.trim() : null,
            password: password.trim()
        });
        req.session.success = `Student account '${trimmedId}' created successfully.`;
    } catch (err) {
        console.error("Student creation error:", err);
        req.session.error = "Failed to create student account.";
    }

    res.redirect('/admin/students');
};

exports.getCsvImport = (req, res) => {
    const error = req.session.error || null;
    const success = req.session.success || null;
    const importSummary = req.session.importSummary || null;

    req.session.error = null;
    req.session.success = null;
    req.session.importSummary = null;

    res.render('admin/csv_import', {
        title: 'CSV Bulk Student Import - Admin Console',
        user: {
            id: req.session.userId,
            username: req.session.userName,
            role: req.session.userRole
        },
        error,
        success,
        importSummary
    });
};

exports.importCsv = async (req, res) => {
    if (!req.file) {
        req.session.error = "Please upload a valid CSV file.";
        return res.redirect('/admin/students/import');
    }

    try {
        const summary = await csvService.processStudentCsv(req.file.path);
        req.session.importSummary = summary;
        req.session.success = `${summary.successCount} student(s) imported successfully.`;
    } catch (err) {
        console.error("CSV import error:", err);
        req.session.error = err.message || "Failed to process CSV file.";
    }

    res.redirect('/admin/students/import');
};

exports.downloadSampleCsv = (req, res) => {
    const csvContent = "student_id,dob,password\r\nSTU001,2005-01-15,password123\r\nSTU002,2004-08-22,password456\r\nSTU003,2005-03-10,securePass789\r\n";
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="sample_students_template.csv"');
    res.status(200).send(csvContent);
};

exports.getDepartments = async (req, res) => {
    const departmentUsers = UserModel.findAllDepartments();
    const departmentList = DepartmentModel.getStats();
    const allowedDepartments = departmentList.map(d => d.name);

    // Dynamically retrieve supported categories from the active NLP model
    let supportedNlpCategories = [];
    try {
        supportedNlpCategories = await aiService.getSupportedCategories();
    } catch (e) {
        supportedNlpCategories = DepartmentModel.getAllNames();
    }

    const error = req.session.error || null;
    const success = req.session.success || null;
    req.session.error = null;
    req.session.success = null;

    res.render('admin/departments', {
        title: 'Department Management - Admin Console',
        user: {
            id: req.session.userId,
            username: req.session.userName,
            role: req.session.userRole
        },
        departments: departmentUsers,
        departmentList,
        allowedDepartments,
        supportedNlpCategories,
        error,
        success
    });
};

exports.createDepartment = (req, res) => {
    const { user_id, department_name, password } = req.body;

    if (!user_id || !department_name || !password) {
        req.session.error = "User ID, Department Name, and Password are all required.";
        return res.redirect('/admin/departments');
    }

    const trimmedDept = department_name.trim();

    // Case-insensitive verification against dynamically registered departments
    const deptRecord = DepartmentModel.findByName(trimmedDept);
    if (!deptRecord) {
        req.session.error = `Invalid department. Department '${trimmedDept}' is not registered. Please add it using 'Add Department' first.`;
        return res.redirect('/admin/departments');
    }

    const trimmedUserId = user_id.trim();
    const existing = UserModel.findByUserId(trimmedUserId);
    if (existing) {
        req.session.error = `User ID '${trimmedUserId}' is already in use.`;
        return res.redirect('/admin/departments');
    }

    try {
        UserModel.createDepartment({
            userId: trimmedUserId,
            departmentName: deptRecord.name,
            password: password.trim()
        });
        req.session.success = `Department user '${trimmedUserId}' created successfully for ${deptRecord.name}.`;
    } catch (err) {
        console.error("Department creation error:", err);
        req.session.error = "Failed to create department user.";
    }

    res.redirect('/admin/departments');
};

exports.addDynamicDepartment = async (req, res) => {
    const { name, user_id, password } = req.body;

    if (!name || !name.trim()) {
        req.session.error = "Department name is required.";
        return res.redirect('/admin/departments');
    }

    const trimmedName = name.trim();

    if (trimmedName.length < 2 || trimmedName.length > 50) {
        req.session.error = "Department name must be between 2 and 50 characters.";
        return res.redirect('/admin/departments');
    }

    const validation = await aiService.validateDepartmentName(trimmedName);
    if (!validation.isValid) {
        const supported = await aiService.getSupportedCategories();
        req.session.error = `Invalid department name '${trimmedName}'. New departments must match a category supported by the trained NLP model. Supported categories: ${supported.join(', ')}`;
        return res.redirect('/admin/departments');
    }

    const canonicalName = validation.canonicalName;

    if (DepartmentModel.exists(canonicalName)) {
        req.session.error = `Department '${canonicalName}' already exists (department names are case-insensitive).`;
        return res.redirect('/admin/departments');
    }

    try {
        const newDept = DepartmentModel.create({ name: canonicalName, isNlpRouted: 1 });

        // If initial credentials provided, provision the account immediately
        if (user_id && user_id.trim() && password && password.trim()) {
            const trimmedUserId = user_id.trim();
            const existingUser = UserModel.findByUserId(trimmedUserId);
            if (existingUser) {
                req.session.error = `Department '${newDept.name}' was created, but User ID '${trimmedUserId}' is already in use. You can assign another account below.`;
                return res.redirect('/admin/departments');
            }

            UserModel.createDepartment({
                userId: trimmedUserId,
                departmentName: newDept.name,
                password: password.trim()
            });

            req.session.success = `Department '${newDept.name}' registered and account '${trimmedUserId}' provisioned successfully!`;
        } else {
            req.session.success = `Department '${newDept.name}' registered successfully. You can now provision accounts for it.`;
        }
    } catch (err) {
        console.error("Add dynamic department error:", err);
        req.session.error = err.message || "Failed to register department.";
    }

    res.redirect('/admin/departments');
};

