const Database = require('better-sqlite3');
const path = require('path');
const bcrypt = require('bcryptjs');

// Connect to SQLite Database
const dbPath = path.join(__dirname, '..', 'hostel.db');
const db = new Database(dbPath, process.env.DB_VERBOSE === 'true' ? { verbose: console.log } : {});

// Enable foreign keys
db.pragma('foreign_keys = ON');

function initDB() {
    console.log("Initializing database tables...");

    // Create Users Table
    // role can be: Student, Department, Admin
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('Student', 'Department', 'Admin')),
            student_id TEXT,
            dob TEXT,
            department_name TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    // Ensure dob column exists in existing database
    try {
        db.exec(`ALTER TABLE users ADD COLUMN dob TEXT`);
    } catch (e) {
        // dob column already exists
    }

    // Create Complaints Table
    // status can be: Open, Resolved
    db.exec(`
        CREATE TABLE IF NOT EXISTS complaints (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT NOT NULL,
            complaint_text TEXT NOT NULL,
            department_name TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Open' CHECK(status IN ('Open', 'Resolved')),
            remark TEXT,
            admin_feedback TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            resolved_at DATETIME,
            FOREIGN KEY(student_id) REFERENCES users(user_id)
        )
    `);

    // Ensure admin_feedback column exists in existing database
    try {
        db.exec(`ALTER TABLE complaints ADD COLUMN admin_feedback TEXT`);
    } catch (e) {
        // admin_feedback column already exists
    }

    // Create Dynamic Departments Table
    db.exec(`
        CREATE TABLE IF NOT EXISTS departments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE COLLATE NOCASE NOT NULL,
            is_nlp_routed INTEGER DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    seedDefaults();
}

function seedDefaults() {
    // 0. Seed Core NLP Departments Table
    const defaultDepts = [
        { name: 'Electrical', is_nlp: 1 },
        { name: 'Plumbing', is_nlp: 1 },
        { name: 'Cleaning', is_nlp: 1 },
        { name: 'Internet', is_nlp: 1 },
        { name: 'Maintenance', is_nlp: 1 }
    ];
    const insertDeptTable = db.prepare(`INSERT OR IGNORE INTO departments (name, is_nlp_routed) VALUES (?, ?)`);
    for (const d of defaultDepts) {
        insertDeptTable.run(d.name, d.is_nlp);
    }

    // 1. Seed Admin
    const checkAdmin = db.prepare(`SELECT * FROM users WHERE user_id = ?`);
    const admin = checkAdmin.get('admin');

    if (!admin) {
        const salt = bcrypt.genSaltSync(10);
        const hash = bcrypt.hashSync('admin123', salt);
        const insertAdmin = db.prepare(`
            INSERT INTO users (user_id, password_hash, role) 
            VALUES (?, ?, ?)
        `);
        insertAdmin.run('admin', hash, 'Admin');
        console.log("Default admin account created successfully (admin / admin123).");
    }

    // 2. Seed Default Student for testing
    const checkStudent = db.prepare(`SELECT * FROM users WHERE user_id = ?`);
    const student = checkStudent.get('STU101');
    if (!student) {
        const salt = bcrypt.genSaltSync(10);
        const hash = bcrypt.hashSync('student123', salt);
        const insertStudent = db.prepare(`
            INSERT INTO users (user_id, password_hash, role, student_id)
            VALUES (?, ?, ?, ?)
        `);
        insertStudent.run('STU101', hash, 'Student', 'STU101');
        console.log("Default student account created (STU101 / student123).");
    }

    // 3. Seed Default Department Accounts for all 5 NLP Categories
    const departments = [
        { id: 'dept_electrical', name: 'Electrical', pass: 'dept123' },
        { id: 'dept_plumbing', name: 'Plumbing', pass: 'dept123' },
        { id: 'dept_cleaning', name: 'Cleaning', pass: 'dept123' },
        { id: 'dept_internet', name: 'Internet', pass: 'dept123' },
        { id: 'dept_maintenance', name: 'Maintenance', pass: 'dept123' }
    ];

    const checkDeptStmt = db.prepare(`SELECT * FROM users WHERE user_id = ?`);
    const insertDeptStmt = db.prepare(`
        INSERT INTO users (user_id, password_hash, role, department_name)
        VALUES (?, ?, 'Department', ?)
    `);

    for (const d of departments) {
        const existing = checkDeptStmt.get(d.id);
        if (!existing) {
            const salt = bcrypt.genSaltSync(10);
            const hash = bcrypt.hashSync(d.pass, salt);
            insertDeptStmt.run(d.id, hash, d.name);
            console.log(`Default department account created (${d.id} / ${d.pass} - ${d.name}).`);
        }
    }
}

// Ensure the db is initialized when this file is required
initDB();

module.exports = db;
