const ComplaintModel = require('../models/complaintModel');
const aiService = require('../services/aiService');

exports.getDashboard = (req, res) => {
    const studentId = req.session.studentId || req.session.userName;
    const complaints = ComplaintModel.findByStudentId(studentId);
    const stats = ComplaintModel.getStudentStats(studentId);

    const error = req.session.error || null;
    const success = req.session.success || null;
    req.session.error = null;
    req.session.success = null;

    res.render('student/dashboard', {
        title: 'Student Dashboard - Hostel Complaint System',
        user: {
            id: req.session.userId,
            username: req.session.userName,
            role: req.session.userRole,
            studentId: studentId
        },
        complaints,
        stats,
        error,
        success
    });
};

exports.submitComplaint = async (req, res) => {
    const studentId = req.session.studentId || req.session.userName;
    const { complaint_text } = req.body;

    if (!complaint_text || typeof complaint_text !== 'string' || complaint_text.trim().length < 5) {
        req.session.error = "Please describe your complaint with at least 5 characters.";
        return res.redirect('/student/dashboard');
    }

    if (complaint_text.trim().length > 1000) {
        req.session.error = "Complaint description is too long (maximum 1,000 characters).";
        return res.redirect('/student/dashboard');
    }

    try {
        const predictedDepartment = await aiService.classifyComplaint(complaint_text);

        ComplaintModel.create({
            studentId,
            complaintText: complaint_text.trim(),
            departmentName: predictedDepartment
        });

        req.session.success = `Complaint submitted successfully. Automatically routed to the ${predictedDepartment} department.`;
        return res.redirect('/student/dashboard');
    } catch (err) {
        console.error("Complaint classification error:", err.message);
        req.session.error = err.message || "Failed to route complaint via NLP service. Please ensure the Python AI server is running.";
        return res.redirect('/student/dashboard');
    }
};
