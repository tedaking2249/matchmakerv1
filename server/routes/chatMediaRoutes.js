const express = require('express');
const multer = require('multer');
const os = require('os');
const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;
const { protect } = require('../middleware/authMiddleware');
require('../config/cloudinary'); // loads the Cloudinary credentials

const router = express.Router();
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, os.tmpdir()),
    filename: (_req, file, cb) =>
      cb(null, 'room_' + Date.now() + '_' + Math.round(Math.random() * 1000000) + path.extname(file.originalname || '').toLowerCase()),
  }),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = IMAGE_TYPES.includes(file.mimetype) || file.mimetype.startsWith('audio/');
    cb(ok ? null : new Error('Only photos and voice messages are allowed.'), ok);
  },
});

// Light limit per server instance: 20 uploads per 10 minutes per user
const recent = new Map();

// POST /api/chat-media/upload  (form field: file)
router.post('/upload', protect, (req, res) => {
  const now = Date.now();
  const times = (recent.get(req.user.id) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (times.length >= 20) return res.status(429).json({ error: 'Too many uploads. Please wait a few minutes.' });
  times.push(now);
  recent.set(req.user.id, times);

  upload.single('file')(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (4 MB max).' : err.message });
    }
    const file = req.file;
    try {
      if (!file) return res.status(400).json({ error: 'No file received' });
      const isAudio = file.mimetype.startsWith('audio/');
      const result = await cloudinary.uploader.upload(file.path, {
        folder: 'unimatch/rooms',
        resource_type: isAudio ? 'video' : 'image',
      });
      res.json({ url: result.secure_url, kind: isAudio ? 'audio' : 'img' });
    } catch (error) {
      console.error('Room media upload error:', error.message);
      res.status(500).json({ error: 'Upload failed' });
    } finally {
      if (file) fs.promises.unlink(file.path).catch(() => {});
    }
  });
});

module.exports = router;
