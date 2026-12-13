const express = require('express');
const multer = require('multer');
const os = require('os');
const fs = require('fs');
const cloudinary = require('cloudinary').v2;
const db = require('../config/db');
const { protect } = require('../middleware/authMiddleware');
require('../config/cloudinary'); // loads the Cloudinary credentials

const router = express.Router();

// The browser encrypts every file before upload, so only unreadable bytes arrive here
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, os.tmpdir()),
    filename: (_req, _file, cb) => cb(null, 'chat_' + Date.now() + '_' + Math.round(Math.random() * 1000000) + '.bin'),
  }),
  limits: { fileSize: 4 * 1024 * 1024 },
});

// POST /api/media/upload  (form fields: matchId, file)
router.post('/upload', protect, (req, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (4 MB max).' : 'Upload failed' });
    }
    const file = req.file;
    try {
      if (!file) return res.status(400).json({ error: 'No file received' });
      const [member] = await db.execute(
        'SELECT match_id FROM matches WHERE match_id = ? AND (user_one_id = ? OR user_two_id = ?)',
        [req.body.matchId, req.user.id, req.user.id]
      );
      if (!member.length) return res.status(403).json({ error: 'Access denied' });
      const result = await cloudinary.uploader.upload(file.path, { folder: 'unimatch/chat', resource_type: 'raw' });
      res.json({ url: result.secure_url });
    } catch (error) {
      console.error('Media upload error:', error.message);
      res.status(500).json({ error: 'Upload failed' });
    } finally {
      if (file) fs.promises.unlink(file.path).catch(() => {});
    }
  });
});

module.exports = router;
