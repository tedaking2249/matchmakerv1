const express = require('express');
const db = require('../config/db');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

let ready;
router.use(async (req, res, next) => {
  try {
    await (ready ||= db.execute(`CREATE TABLE IF NOT EXISTS user_keys (
      user_id INT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
      public_key TEXT NOT NULL, encrypted_private_key TEXT NOT NULL,
      salt VARCHAR(32) NOT NULL, iv VARCHAR(24) NOT NULL)`));
    next();
  } catch (error) {
    ready = null;
    console.error('Key table error:', error.message);
    res.status(500).json({ message: 'Chat keys are unavailable.' });
  }
});
const fail = (res, error) => {
  console.error('Key error:', error.message);
  res.status(500).json({ message: 'Chat key request failed.' });
};

router.get('/me', protect, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT public_key, encrypted_private_key, salt, iv FROM user_keys WHERE user_id = ?', [req.user.id]);
    if (!rows.length) return res.status(404).json({ message: 'No chat key yet.' });
    res.json(rows[0]);
  } catch (error) { fail(res, error); }
});

router.post('/me', protect, async (req, res) => {
  const { public_key, encrypted_private_key, salt, iv } = req.body;
  const values = [public_key, encrypted_private_key, salt, iv];
  if (values.some((v) => typeof v !== 'string' || !v || v.length > 2000)) {
    return res.status(400).json({ message: 'Invalid key data.' });
  }
  try {
    const [rows] = await db.execute('SELECT user_id FROM user_keys WHERE user_id = ?', [req.user.id]);
    if (rows.length) return res.status(409).json({ message: 'A chat key already exists.' });
    await db.execute(
      'INSERT INTO user_keys (user_id, public_key, encrypted_private_key, salt, iv) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, ...values]);
    res.status(201).json({ success: true });
  } catch (error) { fail(res, error); }
});

router.get('/:userId', protect, async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT public_key FROM user_keys WHERE user_id = ?',
      [parseInt(req.params.userId, 10) || 0]);
    if (!rows.length) return res.status(404).json({ message: 'This person has not set up encrypted chat yet.' });
    res.json(rows[0]);
  } catch (error) { fail(res, error); }
});

module.exports = router;