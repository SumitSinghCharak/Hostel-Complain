const express = require('express');
const router = express.Router();
const departmentController = require('../controllers/departmentController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

router.use(requireAuth, requireRole('Department'));

router.get('/dashboard', departmentController.getDashboard);
router.post('/complaints/:id/remark', departmentController.addRemark);
router.post('/complaints/:id/resolve', departmentController.resolveComplaint);

module.exports = router;
