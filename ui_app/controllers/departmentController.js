const ComplaintModel = require('../models/complaintModel');

exports.getDashboard = (req, res) => {
    const departmentName = req.session.departmentName;

    if (!departmentName) {
        req.session.error = "Your account is not associated with an authorized department.";
        return res.redirect('/login');
    }

    const statusFilter = req.query.status || 'All';
    const searchQuery = req.query.search || '';

    const complaints = ComplaintModel.findByDepartmentWithFilters(departmentName, {
        status: statusFilter,
        search: searchQuery
    });

    const stats = ComplaintModel.getDepartmentStats(departmentName);

    const error = req.session.error || null;
    const success = req.session.success || null;
    req.session.error = null;
    req.session.success = null;

    res.render('department/dashboard', {
        title: `${departmentName} Department - Hostel Complaint Management`,
        user: {
            id: req.session.userId,
            username: req.session.userName,
            role: req.session.userRole,
            departmentName: departmentName
        },
        complaints,
        stats,
        currentStatus: statusFilter,
        searchQuery,
        error,
        success
    });
};

exports.addRemark = (req, res) => {
    const { id } = req.params;
    const { remark } = req.body;
    const departmentName = req.session.departmentName;

    if (!remark || remark.trim().length === 0) {
        if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
            return res.status(400).json({ error: "Remark cannot be empty." });
        }
        req.session.error = "Remark cannot be empty.";
        return res.redirect('/department/dashboard');
    }

    const complaint = ComplaintModel.findById(id);
    if (!complaint || complaint.department_name !== departmentName) {
        if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
            return res.status(403).json({ error: "You are not authorized to update remarks on this complaint." });
        }
        req.session.error = "You are not authorized to update remarks on this complaint.";
        return res.redirect('/department/dashboard');
    }

    ComplaintModel.addRemarkByDepartment(id, departmentName, remark.trim());

    if (req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'))) {
        return res.json({ success: true, id, remark: remark.trim() });
    }

    req.session.success = `Remark added to complaint #${id}.`;
    res.redirect('/department/dashboard');
};

exports.resolveComplaint = (req, res) => {
    const { id } = req.params;
    const { remark } = req.body;
    const departmentName = req.session.departmentName;

    const complaint = ComplaintModel.findById(id);
    if (!complaint) {
        req.session.error = "Complaint not found.";
        return res.redirect('/department/dashboard');
    }

    // Role check: Department can ONLY resolve complaints assigned to their department
    if (complaint.department_name !== departmentName) {
        req.session.error = "Unauthorized: You cannot resolve complaints assigned to another department.";
        return res.redirect('/department/dashboard');
    }

    // Department can ONLY transition Open -> Resolved
    if (complaint.status !== 'Open') {
        req.session.error = "This complaint is already marked as Resolved.";
        return res.redirect('/department/dashboard');
    }

    const result = ComplaintModel.resolveByDepartment(id, departmentName, remark ? remark.trim() : null);

    if (result.changes > 0) {
        req.session.success = `Complaint #${id} successfully marked as Resolved.`;
    } else {
        req.session.error = "Could not resolve complaint. Please try again.";
    }

    res.redirect('/department/dashboard');
};
