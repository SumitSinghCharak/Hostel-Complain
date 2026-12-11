const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');

router.use(requireAuth, requireRole('Student'));

router.get('/dashboard', studentController.getDashboard);
router.post('/complaints', studentController.submitComplaint);

module.exports = router;
