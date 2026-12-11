// Middleware to restrict access to specific roles
exports.requireRole = (requiredRoles) => {
    const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
    
    return (req, res, next) => {
        if (!req.session || !req.session.userId) {
            req.session.error = "Please log in to access this page.";
            return res.redirect('/login');
        }
        
        if (roles.includes(req.session.userRole)) {
            return next();
        }
        
        // If not authorized for this specific role, redirect back to their own dashboard
        switch (req.session.userRole) {
            case 'Admin':
                return res.redirect('/admin/dashboard');
            case 'Student':
                return res.redirect('/student/dashboard');
            case 'Department':
                return res.redirect('/department/dashboard');
            default:
                req.session.error = "Unauthorized access.";
                return res.redirect('/login');
        }
    };
};
