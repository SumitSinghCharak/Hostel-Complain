const UserModel = require('../models/userModel');
const bcrypt = require('bcryptjs');
const SessionManager = require('../services/sessionManager');

exports.getLoginPage = (req, res) => {
    const tabId = req.query.tab_id || (req.body && req.body.tab_id) || req.headers['x-tab-id'] || null;

    // If this specific tab is already authenticated, redirect directly to its role dashboard
    if (tabId && req.session && req.session.tabs && req.session.tabs[tabId]) {
        return redirectBasedOnRole(req, res, req.session.tabs[tabId].role);
    }
    
    // Retrieve flash messages if stored in session
    const error = req.session ? req.session.error : null;
    const success = req.session ? req.session.success : null;
    if (req.session) {
        req.session.error = null;
        req.session.success = null;
    }

    res.render('auth/login', {
        title: 'Sign In - Hostel Complaint System',
        error,
        success,
        currentTabId: tabId
    });
};

exports.login = (req, res) => {
    const { user_id, password } = req.body;
    const tabId = req.body.tab_id || req.query.tab_id || req.headers['x-tab-id'] || null;
    
    if (!user_id || !password) {
        req.session.error = "User ID and password are required.";
        return res.redirect('/login');
    }
    
    const trimmedId = user_id.trim();
    const user = UserModel.findByUserId(trimmedId);
    
    if (!user) {
        req.session.error = "Invalid credentials. Please verify your User ID and password.";
        return res.redirect('/login');
    }
    
    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
        req.session.error = "Invalid credentials. Please verify your User ID and password.";
        return res.redirect('/login');
    }
    
    // Register authenticated user in SessionManager (both multi-role & tab-specific containers)
    SessionManager.setAuthenticatedUser(req, user, tabId);
    
    redirectBasedOnRole(req, res, user.role);
};

exports.logout = (req, res) => {
    if (!req.session) {
        return res.redirect('/login');
    }

    const tabId = req.query.tab_id || (req.body && req.body.tab_id) || req.headers['x-tab-id'] || null;
    const referer = req.get('Referrer') || '';
    let roleToLogout = req.query.role || null;

    if (!roleToLogout) {
        if (referer.includes('/admin')) roleToLogout = 'Admin';
        else if (referer.includes('/student')) roleToLogout = 'Student';
        else if (referer.includes('/department')) roleToLogout = 'Department';
        else if (req.session.userRole) roleToLogout = req.session.userRole;
    }

    const isCompletelyEmpty = SessionManager.removeAuthenticatedUser(req, tabId, roleToLogout);

    if (isCompletelyEmpty) {
        req.session.destroy((err) => {
            if (err) {
                console.error("Session destruction error:", err);
            }
            res.clearCookie('connect.sid');
            return res.redirect('/login');
        });
    } else {
        return res.redirect('/login');
    }
};

function redirectBasedOnRole(req, res, role = null) {
    const targetRole = role || (req.session && req.session.userRole);
    switch (targetRole) {
        case 'Admin':
            return res.redirect('/admin/dashboard');
        case 'Student':
            return res.redirect('/student/dashboard');
        case 'Department':
            return res.redirect('/department/dashboard');
        default:
            if (req.session) {
                req.session.destroy();
            }
            return res.redirect('/login');
    }
}

