const uploadImage = require('../config/cloudinary');
const User   = require('../models/userModel');
const db     = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { checkVerification, clearVerification } = require('./otpController');

// ── REGISTER ─────────────────────────────────────────────────────────────────
exports.register = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const { full_name, email, password, gender, university, age, batch_year } = req.body;

    if (!full_name || !email || !password || !gender) {
      connection.release();
      return res.status(400).json({ message: 'Full name, email, password, and gender are required.' });
    }
    if (!(parseInt(age, 10) >= 18)) {
      connection.release();
      return res.status(400).json({ message: 'You must be at least 18 years old to register.' });
    }
    if (password.length < 6) {
      connection.release();
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    // Email must have been confirmed with the OTP code first
    if (!(await checkVerification(email, req.body.verification_token))) {
      connection.release();
      return res.status(400).json({ message: 'Please verify your email with the code we sent before creating your account.' });
    }

    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      connection.release();
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    await connection.beginTransaction();

    const password_hash = await bcrypt.hash(password, 10);

    const picturePath = req.file
      ? await uploadImage(req.file.path)
      : `https://ui-avatars.com/api/?name=${encodeURIComponent(full_name)}&background=b44fdf&color=fff&size=150`;

    // NEW ACCOUNTS start as "Pending" — admin must approve before they can log in
    const [userResult] = await connection.execute(
      'INSERT INTO users (full_name, email, password_hash, gender, status, is_verified) VALUES (?, ?, ?, ?, "Active", 1)',
      [full_name, email.trim().toLowerCase(), password_hash, gender]
    );

    await connection.execute(
      'INSERT INTO profiles (user_id, age, major, bio, profile_picture, university, batch_year, interests) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [userResult.insertId, parseInt(age) || 18, 'New Student', String(req.body.bio || '').trim().slice(0, 150), picturePath, university || '', batch_year || '1st Year', String(req.body.interests || '').slice(0, 300)]
    );

    await connection.commit();
    await clearVerification(email).catch(() => {});
    res.status(201).json({ message: 'Your account is ready. You can log in now.' });
  } catch (error) {
    await connection.rollback();
    console.error('Register Error:', error);
    res.status(500).json({ message: 'Registration failed.', detail: error.message });
  } finally {
    connection.release();
  }
};

// ── LOGIN ─────────────────────────────────────────────────────────────────────
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    // Fetch user from DB
    const user = await User.findByEmail(email);
    if (!user) {
      return res.status(404).json({ message: 'No account found with that email.' });
    }

    // Block based on account status — Pending check BEFORE password check
    if (user.status === 'Pending') {
      return res.status(403).json({ message: 'Your account is pending admin approval. Please wait until an administrator approves your registration.' });
    }
    if (user.status === 'Banned') {
      return res.status(403).json({ message: 'Your account has been banned.' });
    }
    if (user.status === 'Suspended') {
      return res.status(403).json({ message: 'Your account is suspended.' });
    }
    if (user.status === 'Frozen') {
      return res.status(403).json({ message: 'Your account has been temporarily frozen.' });
    }

    // Verify password
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Incorrect password.' });
    }

    // Check JWT_SECRET is set
    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is not set in .env');
      return res.status(500).json({ message: 'Server configuration error.' });
    }

    // Sign token
    const token = jwt.sign(
      { id: user.user_id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Get profile picture (non-critical — don't fail login if missing)
    let profilePicture = null;
    try {
      const [rows] = await db.execute(
        'SELECT profile_picture FROM profiles WHERE user_id = ?',
        [user.user_id]
      );
      if (rows.length > 0) profilePicture = rows[0].profile_picture;
    } catch (_) {}

    return res.json({
      token,
      user: {
        id:      user.user_id,
        name:    user.full_name,
        email:   user.email,
        role:    user.role,
        status:  user.status,
        picture: profilePicture, profile_picture: profilePicture,
      },
    });

  } catch (error) {
    console.error('Login Error:', error.message);
    return res.status(500).json({ message: 'Login failed.', detail: error.message });
  }
};

