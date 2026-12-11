// Middleware to check if user is authenticated
exports.requireAuth = (req, res, next) => {
    if (req.session && req.session.userId) {
        return next();
    }
    req.session.error = "Please log in to access this page.";
    return res.redirect('/login');
};
