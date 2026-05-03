const express = require('express');
const router  = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const adminController = require('../controllers/adminController');

// All routes require login + Admin role
router.use(protect, authorize('Admin'));

// ── Dashboard ────────────────────────────────────
router.get('/stats', adminController.getDashboardStats);

// ── User Management ──────────────────────────────
router.get('/users',                      adminController.getAllUsers);
router.get('/users/:userId',              adminController.getUserById);
router.patch('/users/:userId/status',     adminController.updateUserStatus);
router.delete('/users/:userId',           adminController.deleteUser);

// ── Report Management ────────────────────────────
router.get('/reports',                    adminController.getAllReports);
router.get('/reports/:reportId',          adminController.getReportById);
router.patch('/reports/:reportId/status', adminController.updateReportStatus);

module.exports = router;
