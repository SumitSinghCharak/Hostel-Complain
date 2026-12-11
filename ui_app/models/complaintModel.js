const db = require('../database/database');

const ComplaintModel = {
    /**
     * Creates a new complaint assigned to the predicted department
     */
    create: ({ studentId, complaintText, departmentName }) => {
        const stmt = db.prepare(`
            INSERT INTO complaints (student_id, complaint_text, department_name, status)
            VALUES (?, ?, ?, 'Open')
        `);
        const info = stmt.run(studentId, complaintText, departmentName);
        return ComplaintModel.findById(info.lastInsertRowid);
    },

    /**
     * Finds a complaint by ID
     */
    findById: (id) => {
        const stmt = db.prepare(`
            SELECT * FROM complaints WHERE id = ?
        `);
        return stmt.get(id);
    },

    /**
     * Gets all complaints submitted by a specific student
     */
    findByStudentId: (studentId) => {
        const stmt = db.prepare(`
            SELECT * FROM complaints
            WHERE student_id = ?
            ORDER BY datetime(created_at) DESC
        `);
        return stmt.all(studentId);
    },

    /**
     * Computes statistics for a student's dashboard
     */
    getStudentStats: (studentId) => {
        const totalStmt = db.prepare(`SELECT COUNT(*) as count FROM complaints WHERE student_id = ?`);
        const openStmt = db.prepare(`SELECT COUNT(*) as count FROM complaints WHERE student_id = ? AND status = 'Open'`);
        const resolvedStmt = db.prepare(`SELECT COUNT(*) as count FROM complaints WHERE student_id = ? AND status = 'Resolved'`);

        return {
            total: totalStmt.get(studentId).count,
            open: openStmt.get(studentId).count,
            resolved: resolvedStmt.get(studentId).count
        };
    },

    /**
     * Gets complaints assigned to a specific department
     */
    findByDepartment: (departmentName) => {
        const stmt = db.prepare(`
            SELECT * FROM complaints
            WHERE department_name = ?
            ORDER BY datetime(created_at) DESC
        `);
        return stmt.all(departmentName);
    },

    /**
     * Gets complaints assigned to a specific department with optional status and search filters
     */
    findByDepartmentWithFilters: (departmentName, { status, search } = {}) => {
        let query = `SELECT * FROM complaints WHERE department_name = ?`;
        const params = [departmentName];

        if (status && (status === 'Open' || status === 'Resolved')) {
            query += ` AND status = ?`;
            params.push(status);
        }

        if (search && search.trim()) {
            query += ` AND (complaint_text LIKE ? OR student_id LIKE ?)`;
            const searchTerm = `%${search.trim()}%`;
            params.push(searchTerm, searchTerm);
        }

        query += ` ORDER BY datetime(created_at) DESC`;

        const stmt = db.prepare(query);
        return stmt.all(...params);
    },

    /**
     * Computes statistics for a specific department
     */
    getDepartmentStats: (departmentName) => {
        const totalStmt = db.prepare(`SELECT COUNT(*) as count FROM complaints WHERE department_name = ?`);
        const openStmt = db.prepare(`SELECT COUNT(*) as count FROM complaints WHERE department_name = ? AND status = 'Open'`);
        const resolvedStmt = db.prepare(`SELECT COUNT(*) as count FROM complaints WHERE department_name = ? AND status = 'Resolved'`);

        return {
            total: totalStmt.get(departmentName).count,
            open: openStmt.get(departmentName).count,
            resolved: resolvedStmt.get(departmentName).count
        };
    },

    /**
     * Department resolves an Open complaint belonging strictly to that department
     */
    resolveByDepartment: (id, departmentName, remark) => {
        const trimmedRemark = (remark && typeof remark === 'string') ? remark.trim() : null;
        const stmt = db.prepare(`
            UPDATE complaints
            SET status = 'Resolved',
                remark = CASE 
                    WHEN ? IS NOT NULL AND ? != '' THEN ? 
                    ELSE remark 
                END,
                admin_feedback = NULL,
                resolved_at = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND department_name = ? AND status = 'Open'
        `);
        return stmt.run(trimmedRemark, trimmedRemark, trimmedRemark, id, departmentName);
    },

    /**
     * Department adds or updates remark on their assigned complaint
     */
    addRemarkByDepartment: (id, departmentName, remark) => {
        const stmt = db.prepare(`
            UPDATE complaints
            SET remark = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND department_name = ?
        `);
        return stmt.run(remark, id, departmentName);
    },

    /**
     * Gets all complaints across all departments (for Admin) with optional filters
     */
    findAllWithFilters: ({ department, status, search } = {}) => {
        let query = `SELECT * FROM complaints WHERE 1=1`;
        const params = [];

        if (department && department.trim() && department !== 'All') {
            query += ` AND department_name = ?`;
            params.push(department.trim());
        }

        if (status && (status === 'Open' || status === 'Resolved')) {
            query += ` AND status = ?`;
            params.push(status);
        }

        if (search && search.trim()) {
            query += ` AND (complaint_text LIKE ? OR student_id LIKE ?)`;
            const searchTerm = `%${search.trim()}%`;
            params.push(searchTerm, searchTerm);
        }

        query += ` ORDER BY datetime(created_at) DESC`;

        const stmt = db.prepare(query);
        return stmt.all(...params);
    },

    /**
     * Computes overall statistics (for Admin)
     */
    getAdminStats: () => {
        const totalStmt = db.prepare(`SELECT COUNT(*) as count FROM complaints`);
        const openStmt = db.prepare(`SELECT COUNT(*) as count FROM complaints WHERE status = 'Open'`);
        const resolvedStmt = db.prepare(`SELECT COUNT(*) as count FROM complaints WHERE status = 'Resolved'`);
        const studentsStmt = db.prepare(`SELECT COUNT(*) as count FROM users WHERE role = 'Student'`);
        const deptsStmt = db.prepare(`SELECT COUNT(*) as count FROM departments`);

        return {
            totalComplaints: totalStmt.get().count,
            openComplaints: openStmt.get().count,
            resolvedComplaints: resolvedStmt.get().count,
            totalStudents: studentsStmt.get().count,
            totalDepartments: deptsStmt.get().count
        };
    },

    /**
     * Admin reopens a resolved complaint with optional feedback/remark
     */
    reopen: (id, adminFeedback = null) => {
        const stmt = db.prepare(`
            UPDATE complaints
            SET status = 'Open',
                admin_feedback = ?,
                resolved_at = NULL,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND status = 'Resolved'
        `);
        return stmt.run(adminFeedback || null, id);
    }
};

module.exports = ComplaintModel;
