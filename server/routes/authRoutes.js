const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const path     = require('path');
const fs       = require('fs');
const { register, login } = require('../controllers/authController');

/* ── Multer for registration profile photo upload ──
   CHANGE: register now accepts an optional profile_picture file.
   Stored in the same /uploads directory used by userRoutes.
── */
const uploadDir = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const name = `reg_${Date.now()}${ext}`;
    cb(null, name);
  },
});

const fileFilter = (_req, file, cb) => {
  const allowed = /jpeg|jpg|png|webp|gif/;
  if (allowed.test(path.extname(file.originalname).toLowerCase()) &&
      allowed.test(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed.'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 },
});

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user (now with optional profile photo)
 * @access  Public
 */
router.post('/register', upload.single('profile_picture'), register);

/**
 * @route   POST /api/auth/login
 * @access  Public
 */
router.post('/login', login);

module.exports = router;
