const db = require('../database/database');
const bcrypt = require('bcryptjs');

const UserModel = {
    findByUserId: (userId) => {
        const stmt = db.prepare('SELECT * FROM users WHERE user_id = ?');
        return stmt.get(userId);
    },
    
    findById: (id) => {
        const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
        return stmt.get(id);
    },

    create: ({ userId, password, role, studentId = null, dob = null, departmentName = null }) => {
        const salt = bcrypt.genSaltSync(10);
        const hash = bcrypt.hashSync(password, salt);
        const stmt = db.prepare(`
            INSERT INTO users (user_id, password_hash, role, student_id, dob, department_name)
            VALUES (?, ?, ?, ?, ?, ?)
        `);
        return stmt.run(userId, hash, role, studentId, dob, departmentName);
    },

    createStudent: ({ studentId, dob, password }) => {
        const salt = bcrypt.genSaltSync(10);
        const hash = bcrypt.hashSync(password, salt);
        const stmt = db.prepare(`
            INSERT INTO users (user_id, password_hash, role, student_id, dob)
            VALUES (?, ?, 'Student', ?, ?)
        `);
        return stmt.run(studentId, hash, studentId, dob || null);
    },

    createDepartment: ({ userId, departmentName, password }) => {
        const salt = bcrypt.genSaltSync(10);
        const hash = bcrypt.hashSync(password, salt);
        const stmt = db.prepare(`
            INSERT INTO users (user_id, password_hash, role, department_name)
            VALUES (?, ?, 'Department', ?)
        `);
        return stmt.run(userId, hash, departmentName);
    },

    findAllStudents: () => {
        const stmt = db.prepare(`
            SELECT id, user_id, role, student_id, dob, created_at
            FROM users
            WHERE role = 'Student'
            ORDER BY datetime(created_at) DESC
        `);
        return stmt.all();
    },

    findAllDepartments: () => {
        const stmt = db.prepare(`
            SELECT id, user_id, role, department_name, created_at
            FROM users
            WHERE role = 'Department'
            ORDER BY datetime(created_at) DESC
        `);
        return stmt.all();
    },

    findAll: () => {
        const stmt = db.prepare(`
            SELECT id, user_id, role, student_id, dob, department_name, created_at
            FROM users
            ORDER BY datetime(created_at) DESC
        `);
        return stmt.all();
    },

    findByRole: (role) => {
        const stmt = db.prepare(`
            SELECT id, user_id, role, student_id, dob, department_name, created_at
            FROM users
            WHERE role = ?
            ORDER BY datetime(created_at) DESC
        `);
        return stmt.all(role);
    }
};

module.exports = UserModel;
