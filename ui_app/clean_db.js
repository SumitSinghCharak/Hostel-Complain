const db = require('./database/database');

console.log("Cleaning database to remove all demo and test data...");

// 1. Remove all complaints
db.prepare('DELETE FROM complaints').run();
try {
    db.prepare("DELETE FROM sqlite_sequence WHERE name = 'complaints'").run();
} catch (e) { }

// 2. Remove all extra test students and dynamic department accounts created during testing
db.prepare(`
    DELETE FROM users 
    WHERE user_id NOT IN (
        'admin', 
        'STU101', 
        'dept_electrical', 
        'dept_plumbing', 
        'dept_cleaning', 
        'dept_internet', 
        'dept_maintenance'
    )
`).run();

// 3. Remove non-core test departments (e.g., Carpentry) from departments table
db.prepare(`
    DELETE FROM departments 
    WHERE is_nlp_routed = 0
`).run();

const complaintCount = db.prepare('SELECT count(*) as count FROM complaints').get().count;
const departmentCount = db.prepare('SELECT count(*) as count FROM departments').get().count;
const users = db.prepare('SELECT user_id, role, department_name, student_id FROM users ORDER BY role, user_id').all();

console.log(`\nComplaints table: ${complaintCount} records (Clean slate)`);
console.log(`Departments table: ${departmentCount} core departments`);
console.log(`Active institutional accounts: ${users.length}`);
console.table(users);
console.log("\nDatabase is completely demo-free and ready for real operations!");