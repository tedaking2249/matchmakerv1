const uploadImage = require('../config/cloudinary');
const express  = require('express');
const router   = express.Router();
const db       = require('../config/db');
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const { protect } = require('../middleware/authMiddleware');

const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const name = `user_${req.user?.id || Date.now()}_${Date.now()}${ext}`;
    cb(null, name);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed = /jpeg|jpg|png|webp|gif/;
  if (allowed.test(path.extname(file.originalname).toLowerCase()) &&
      allowed.test(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image files (jpg, png, webp, gif) are allowed.'));
  }
};

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });

/** GET /api/users/profile */
router.get('/profile', protect, async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM profiles WHERE user_id = ?', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Profile not found' });
    res.json(rows[0]);
  } catch (error) {
    console.error('Fetch Profile Error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

/** PUT /api/users/profile/interests */
router.put('/profile/interests', protect, async (req, res) => {
  try {
    const { interests } = req.body;
    await db.execute('UPDATE profiles SET interests = ? WHERE user_id = ?', [interests, req.user.id]);
    res.json({ success: true, message: 'Interests updated' });
  } catch (error) {
    console.error('Update Interests Error:', error);
    res.status(500).json({ error: 'Failed to update interests' });
  }
});

/** PUT /api/users/profile/update */
router.put('/profile/update', protect, upload.single('profile_picture'), async (req, res) => {
  try {
    const { bio, university } = req.body;
    if (req.file) {
      const pictureUrl = await uploadImage(req.file.path);
      await db.execute(
        'UPDATE profiles SET bio = ?, profile_picture = ?, university = ? WHERE user_id = ?',
        [bio, pictureUrl, university, req.user.id]
      );
    } else {
      await db.execute(
        'UPDATE profiles SET bio = ?, university = ? WHERE user_id = ?',
        [bio, university, req.user.id]
      );
    }
    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (error) {
    console.error('Profile Update Error:', error);
    res.status(500).json({ error: 'Server error during profile update' });
  }
});

/**
 * POST /api/users/report
 * FIX: Users can submit reports from the chat interface
 */
router.post('/report', protect, async (req, res) => {
  try {
    const { reported_id, reason_type, description } = req.body;
    const reporter_id = req.user.id;

    if (!reported_id || !reason_type) {
      return res.status(400).json({ error: 'reported_id and reason_type are required' });
    }

    const validReasons = ['Scam', 'Harassment', 'Offensive Messages', 'Fake Profile', 'Inappropriate Behavior'];
    if (!validReasons.includes(reason_type)) {
      return res.status(400).json({ error: 'Invalid reason_type' });
    }

    if (parseInt(reported_id) === parseInt(reporter_id)) {
      return res.status(400).json({ error: 'You cannot report yourself' });
    }

    // Check reported user exists
    const [target] = await db.execute('SELECT user_id FROM users WHERE user_id = ?', [reported_id]);
    if (target.length === 0) {
      return res.status(404).json({ error: 'Reported user not found' });
    }

    await db.execute(
      'INSERT INTO reports (reporter_id, reported_id, reason_type, description) VALUES (?, ?, ?, ?)',
      [reporter_id, reported_id, reason_type, description || null]
    );

    // Notify admins (insert into notifications for each admin)
    const [admins] = await db.execute('SELECT user_id FROM users WHERE role = "Admin"');
    for (const admin of admins) {
      await db.execute(
        'INSERT INTO notifications (user_id, type, content) VALUES (?, "System", ?)',
        [admin.user_id, `New report submitted: ${reason_type}`]
      );
    }

    res.status(201).json({ success: true, message: 'Report submitted successfully. Our team will review it.' });
  } catch (error) {
    console.error('Report Error:', error);
    res.status(500).json({ error: 'Failed to submit report', detail: error.message });
  }
});

router.post('/block', protect, async (req, res) => {
  try {
    const me = req.user.id;
    const other = parseInt(req.body.blocked_id, 10);
    if (!other || other === me) return res.status(400).json({ error: 'Invalid user' });
    for (const pair of [[me, other], [other, me]]) {
      await db.execute(
        "INSERT INTO interactions (sender_id, receiver_id, action_type) VALUES (?, ?, 'Skip') ON CONFLICT (sender_id, receiver_id) DO UPDATE SET action_type = 'Skip'",
        pair
      );
    }
    await db.execute(
      'DELETE FROM matches WHERE (user_one_id = ? AND user_two_id = ?) OR (user_one_id = ? AND user_two_id = ?)',
      [me, other, other, me]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Block Error:', error);
    res.status(500).json({ error: 'Failed to block user' });
  }
});

module.exports = router;
