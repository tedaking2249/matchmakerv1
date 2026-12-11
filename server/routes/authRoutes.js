const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const path     = require('path');
const os       = require('os');
const { register, login } = require('../controllers/authController');

/* ── Multer for registration profile photo upload ──
   Uses os.tmpdir() so it works on both local dev and read-only serverless filesystems.
── */
const uploadDir = os.tmpdir();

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

/**
 * @route   POST /api/auth/forgot-password  { email }
 * @route   POST /api/auth/reset-password   { token, password }
 * @access  Public
 */
const { forgotPassword, resetPassword } = require('../controllers/passwordController');
router.post('/forgot-password', forgotPassword);
router.post('/reset-password',  resetPassword);

/**
 * @route   POST /api/auth/send-otp    { email }        → emails a 6-digit code
 * @route   POST /api/auth/verify-otp  { email, code }  → { verification_token }
 * @access  Public
 */
const { sendOtp, verifyOtp } = require('../controllers/otpController');
router.post('/send-otp',   sendOtp);
router.post('/verify-otp', verifyOtp);

module.exports = router;
