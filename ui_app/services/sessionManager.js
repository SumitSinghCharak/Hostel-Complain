/**
 * Session Manager - Multi-Tab & Multi-Role Isolation Engine
 * 
 * Provides per-tab and per-role session independence:
 * 1. Tracks tab-specific sessions via tab_id (backed by browser sessionStorage).
 * 2. Tracks concurrent role-specific sessions (Admin, Student, Department) within the same browser session.
 * 3. Resolves request user context dynamically so tabs never switch roles or collide.
 */

/**
 * Resolves the active user context for the incoming HTTP request
 * @param {import('express').Request} req 
 * @returns {object|null} Active user object or null
 */
function resolveSessionUser(req) {
    if (!req.session) return null;

    const tabId = req.query.tab_id || (req.body && req.body.tab_id) || req.headers['x-tab-id'] || null;

    // 1. Tab-specific session lookup (highest priority for multi-tab browsers)
    if (tabId && req.session.tabs && req.session.tabs[tabId]) {
        return req.session.tabs[tabId];
    }

    // 2. Route-prefix role matching (guarantees role isolation by URL portal)
    if (req.session.authByRole) {
        if (req.path.startsWith('/admin') && req.session.authByRole['Admin']) {
            return req.session.authByRole['Admin'];
        }
        if (req.path.startsWith('/student') && req.session.authByRole['Student']) {
            return req.session.authByRole['Student'];
        }
        if (req.path.startsWith('/department') && req.session.authByRole['Department']) {
            return req.session.authByRole['Department'];
        }
    }

    // 3. Explicit role query parameter (e.g. /login?role=Admin or test requests)
    if (req.query.role && req.session.authByRole && req.session.authByRole[req.query.role]) {
        return req.session.authByRole[req.query.role];
    }

    // 4. Default fallback: Top-level session attributes
    if (req.session.userId) {
        return {
            id: req.session.userId,
            user_id: req.session.userName,
            role: req.session.userRole,
            student_id: req.session.studentId,
            department_name: req.session.departmentName
        };
    }

    return null;
}

/**
 * Registers an authenticated user in the session
 * @param {import('express').Request} req 
 * @param {object} user User record from database
 * @param {string|null} tabId Tab identifier from request
 */
function setAuthenticatedUser(req, user, tabId = null) {
    if (!req.session) return;

    const userPayload = {
        id: user.id,
        user_id: user.user_id,
        role: user.role,
        student_id: user.student_id || null,
        department_name: user.department_name || null
    };

    // 1. Store in multi-role container
    req.session.authByRole = req.session.authByRole || {};
    req.session.authByRole[user.role] = userPayload;

    // 2. Store in tab-specific container if tabId is provided
    if (tabId) {
        req.session.tabs = req.session.tabs || {};
        req.session.tabs[tabId] = userPayload;
    }

    // 3. Keep top-level session synchronized for backwards compatibility
    req.session.userId = userPayload.id;
    req.session.userName = userPayload.user_id;
    req.session.userRole = userPayload.role;
    req.session.studentId = userPayload.student_id;
    req.session.departmentName = userPayload.department_name;
}

/**
 * Logs out an individual tab or role without destroying other active tabs/roles
 * @param {import('express').Request} req 
 * @param {string|null} tabId Tab identifier to log out
 * @param {string|null} role Role to log out
 * @returns {boolean} True if all sessions are empty and session can be fully destroyed
 */
function removeAuthenticatedUser(req, tabId = null, role = null) {
    if (!req.session) return true;

    // 1. Remove from tab container
    if (tabId && req.session.tabs) {
        delete req.session.tabs[tabId];
    }

    // 2. Remove from role container
    if (role && req.session.authByRole) {
        delete req.session.authByRole[role];
    }

    // 3. If tab had a role, verify if other tabs share that role
    if (tabId && !role && req.session.authByRole) {
        // Check if any remaining tab uses this role
        const remainingTabs = Object.values(req.session.tabs || {});
        for (const r of ['Admin', 'Student', 'Department']) {
            const stillUsed = remainingTabs.some(t => t.role === r);
            if (!stillUsed && req.session.authByRole[r]) {
                delete req.session.authByRole[r];
            }
        }
    }

    // Check if any roles or tabs remain
    const remainingRoles = Object.keys(req.session.authByRole || {});
    const remainingTabs = Object.keys(req.session.tabs || {});

    if (remainingRoles.length === 0 && remainingTabs.length === 0) {
        delete req.session.userId;
        delete req.session.userName;
        delete req.session.userRole;
        delete req.session.studentId;
        delete req.session.departmentName;
        return true; // Completely empty
    }

    // Clear top-level pointers if they matched the logged-out user
    if (role && req.session.userRole === role) {
        delete req.session.userId;
        delete req.session.userName;
        delete req.session.userRole;
        delete req.session.studentId;
        delete req.session.departmentName;
    }

    return false;
}

/**
 * Express middleware to manage multi-tab and multi-role request context
 */
function tabSessionMiddleware(req, res, next) {
    const tabId = req.query.tab_id || (req.body && req.body.tab_id) || req.headers['x-tab-id'] || null;
    req.tabId = tabId;

    // Resolve the active user for this specific request
    const activeUser = resolveSessionUser(req);

    if (activeUser) {
        // Sync onto req.session for controllers and middleware that read req.session
        req.session.userId = activeUser.id;
        req.session.userName = activeUser.user_id;
        req.session.userRole = activeUser.role;
        req.session.studentId = activeUser.student_id;
        req.session.departmentName = activeUser.department_name;

        res.locals.currentUser = {
            id: activeUser.id,
            username: activeUser.user_id,
            role: activeUser.role,
            studentId: activeUser.student_id,
            departmentName: activeUser.department_name
        };
        res.locals.currentTabId = tabId;
        req.user = res.locals.currentUser;
    } else {
        // Route-specific security guard:
        // If requesting a role-protected route but no session exists for that role,
        // clear top-level session pointers so unauthorized roles cannot bleed over
        if (req.path.startsWith('/admin') || req.path.startsWith('/student') || req.path.startsWith('/department')) {
            const requiredRole = req.path.startsWith('/admin') ? 'Admin' : (req.path.startsWith('/student') ? 'Student' : 'Department');
            if (!req.session.authByRole || !req.session.authByRole[requiredRole]) {
                delete req.session.userId;
                delete req.session.userName;
                delete req.session.userRole;
                delete req.session.studentId;
                delete req.session.departmentName;
            }
        }
        res.locals.currentUser = null;
        res.locals.currentTabId = tabId;
        req.user = null;
    }

    res.locals.path = req.path;

    // Intercept res.redirect to automatically propagate tab_id across server-side redirects
    const originalRedirect = res.redirect.bind(res);
    res.redirect = function (url) {
        if (tabId && typeof url === 'string' && !url.includes('tab_id=')) {
            const separator = url.includes('?') ? '&' : '?';
            url = `${url}${separator}tab_id=${encodeURIComponent(tabId)}`;
        }
        return originalRedirect(url);
    };

    next();
}

module.exports = {
    resolveSessionUser,
    setAuthenticatedUser,
    removeAuthenticatedUser,
    tabSessionMiddleware
};
