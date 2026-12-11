const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const adminController = require('../controllers/adminController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

// Ensure uploads temporary directory exists
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer configuration for CSV upload
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'import-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const fileFilter = (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.mimetype === 'application/vnd.ms-excel' || file.originalname.toLowerCase().endsWith('.csv')) {
        cb(null, true);
    } else {
        cb(new Error('Only valid .csv files are accepted.'), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 } // 5 MB
});

router.use(requireAuth, requireRole('Admin'));

router.get('/dashboard', adminController.getDashboard);

router.get('/complaints', adminController.getComplaints);
router.post('/complaints/:id/reopen', adminController.reopenComplaint);

router.get('/students', adminController.getStudents);
router.post('/students', adminController.createStudent);

router.get('/students/import', adminController.getCsvImport);
router.post('/students/import', upload.single('csv_file'), adminController.importCsv);
router.get('/students/sample-csv', adminController.downloadSampleCsv);

router.get('/departments', adminController.getDepartments);
router.post('/departments', adminController.createDepartment);
router.post('/departments/new', adminController.addDynamicDepartment);

module.exports = router;
