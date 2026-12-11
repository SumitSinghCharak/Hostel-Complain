require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');

require('./database/database');

const authRoutes = require('./routes/authRoutes');
const studentRoutes = require('./routes/studentRoutes');
const departmentRoutes = require('./routes/departmentRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(session({
    secret: process.env.SESSION_SECRET || 'hostel_complaint_mgmt_production_secret_key_8923',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 1000 * 60 * 60 * 24
    }
}));

const { tabSessionMiddleware, resolveSessionUser } = require('./services/sessionManager');
app.use(tabSessionMiddleware);

app.get('/', (req, res) => {
    const activeUser = resolveSessionUser(req);
    if (activeUser && activeUser.role) {
        switch (activeUser.role) {
            case 'Admin':
                return res.redirect('/admin/dashboard');
            case 'Student':
                return res.redirect('/student/dashboard');
            case 'Department':
                return res.redirect('/department/dashboard');
            default:
                return res.redirect('/login');
        }
    }
    res.redirect('/login');
});

app.use('/', authRoutes);
app.use('/student', studentRoutes);
app.use('/department', departmentRoutes);
app.use('/admin', adminRoutes);

app.use((req, res) => {
    res.status(404).render('auth/login', {
        title: '404 Not Found',
        error: 'The requested resource was not found.',
        success: null
    });
});

app.use((err, req, res, next) => {
    console.error('Unhandled Application Error:', err);
    res.status(500).render('auth/login', {
        title: '500 Server Error',
        error: 'An unexpected internal server error occurred.',
        success: null
    });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Node.js UI server running on http://localhost:${PORT}`);
    });
}

module.exports = app;
