const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { protect } = require('../middleware/authMiddleware');

/**
 * GET /api/notifications
 */
router.get('/', protect, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT
         notification_id,
         type              AS notification_type,
         content,
         is_read,
         created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.user.id]
    );
    res.json(rows);
  } catch (error) {
    console.error('Notifications fetch error:', error.sqlMessage || error.message);
    res.status(500).json({ error: 'Failed to fetch notifications', detail: error.sqlMessage || error.message });
  }
});

/**
 * GET /api/notifications/unread-count
 */
router.get('/unread-count', protect, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0',
      [req.user.id]
    );
    res.json({ count: rows[0].count });
  } catch (error) {
    res.json({ count: 0 });
  }
});

/**
 * POST /api/notifications/message
 */
router.post('/message', protect, async (req, res) => {
  try {
    const { receiverId } = req.body;
    if (!receiverId) return res.status(400).json({ error: 'receiverId required' });
    await db.execute(
      `INSERT INTO notifications (user_id, type, content)
       VALUES (?, 'Message', 'You have a new message 💬')`,
      [receiverId]
    );
    res.json({ success: true });
  } catch (error) {
    res.json({ success: false });
  }
});

/**
 * PUT /api/notifications/:id/read
 */
router.put('/:id/read', protect, async (req, res) => {
  try {
    await db.execute(
      'UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update notification' });
  }
});

/**
 * PUT /api/notifications/mark-all-read
 */
router.put('/mark-all-read', protect, async (req, res) => {
  try {
    await db.execute(
      'UPDATE notifications SET is_read = 1 WHERE user_id = ?',
      [req.user.id]
    );
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to mark all read' });
  }
});

module.exports = router;