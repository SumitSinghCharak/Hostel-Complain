const fs = require('fs');
const csv = require('csv-parser');
const UserModel = require('../models/userModel');

const csvService = {
    /**
     * Parses and imports student records from a CSV file
     * Validates headers, empty fields, duplicates in file, and existing database records
     * Hashes all passwords securely
     * @param {string} filePath - Absolute path to uploaded CSV file
     * @returns {Promise<Object>} Summary of import operation
     */
    processStudentCsv: (filePath) => {
        return new Promise((resolve, reject) => {
            const results = [];
            const seenInFile = new Set();
            const errors = [];
            let rowNumber = 1; // Row 1 is header

            let successCount = 0;
            let duplicateCount = 0;
            let invalidCount = 0;
            let skippedCount = 0;

            const stream = fs.createReadStream(filePath)
                .pipe(csv({
                    mapHeaders: ({ header }) => header.trim().toLowerCase()
                }));

            stream.on('headers', (headers) => {
                const required = ['student_id', 'dob', 'password'];
                const missing = required.filter(h => !headers.includes(h));
                if (missing.length > 0) {
                    stream.destroy();
                    // Clean up file
                    try { fs.unlinkSync(filePath); } catch (e) {}
                    return reject(new Error(`Invalid CSV structure. Missing required columns: ${missing.join(', ')}`));
                }
            });

            stream.on('data', (row) => {
                rowNumber++;
                const studentId = row['student_id'] ? row['student_id'].trim() : '';
                const dob = row['dob'] ? row['dob'].trim() : '';
                const password = row['password'] ? row['password'].trim() : '';

                if (!studentId || !password) {
                    invalidCount++;
                    skippedCount++;
                    errors.push(`Row ${rowNumber}: Missing student_id or password.`);
                    return;
                }

                if (seenInFile.has(studentId)) {
                    duplicateCount++;
                    skippedCount++;
                    errors.push(`Row ${rowNumber}: Duplicate student_id '${studentId}' within CSV file.`);
                    return;
                }
                seenInFile.add(studentId);

                const existing = UserModel.findByUserId(studentId);
                if (existing) {
                    duplicateCount++;
                    skippedCount++;
                    errors.push(`Row ${rowNumber}: Student ID '${studentId}' already exists in database.`);
                    return;
                }

                results.push({ studentId, dob, password, rowNumber });
            });

            stream.on('end', () => {
                for (const student of results) {
                    try {
                        UserModel.createStudent({
                            studentId: student.studentId,
                            dob: student.dob,
                            password: student.password
                        });
                        successCount++;
                    } catch (err) {
                        invalidCount++;
                        skippedCount++;
                        errors.push(`Row ${student.rowNumber}: Database insert failed (${err.message}).`);
                    }
                }

                try {
                    fs.unlinkSync(filePath);
                } catch (e) {}

                resolve({
                    totalRows: rowNumber - 1,
                    successCount,
                    skippedCount,
                    duplicateCount,
                    invalidCount,
                    errors
                });
            });

            stream.on('error', (err) => {
                try { fs.unlinkSync(filePath); } catch (e) {}
                reject(err);
            });
        });
    }
};

module.exports = csvService;
