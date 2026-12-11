const crypto     = require('crypto');
const bcrypt     = require('bcryptjs');
const db         = require('../config/db');
const { sendMail } = require('../config/mailer');
const { passwordResetEmail } = require('../utils/emailTemplates');

const RESET_MINUTES = 30;

// Create the table the first time it is needed (same pattern as newsRoutes)
let ready;
const ensureTable = () => (ready ||= db.execute(`CREATE TABLE IF NOT EXISTS password_resets (
    reset_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
    token_hash VARCHAR(64) UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used SMALLINT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`)
  .catch(err => { ready = null; throw err; }));

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

// The site the reset link points to: first CLIENT_URL entry, else production
const clientUrl = () =>
  ((process.env.CLIENT_URL || '').split(',')[0].trim() || 'https://matchmakerv1.vercel.app')
    .replace(/\/+$/, '');

const sendResetEmail = (to, name, link) =>
  sendMail({ to, ...passwordResetEmail(name, link, RESET_MINUTES) });

// -- POST /api/auth/forgot-password  { email } -------------------------------
exports.forgotPassword = async (req, res) => {
  // Same reply whether or not the email exists, so nobody can probe accounts
  const reply = { message: 'If an account exists for that email, a reset link has been sent.' };
  try {
    const email = String(req.body.email || '').trim();
    if (!email) return res.status(400).json({ message: 'Email is required.' });

    await ensureTable();
    const [users] = await db.execute('SELECT user_id, full_name, email FROM users WHERE email = ?', [email]);
    const user = users[0];
    if (!user) return res.json(reply);

    // At most one email per minute per account
    const [recent] = await db.execute(
      "SELECT reset_id FROM password_resets WHERE user_id = ? AND created_at > NOW() - INTERVAL '1 minute'",
      [user.user_id]
    );
    if (recent.length) return res.json(reply);

    const token = crypto.randomBytes(32).toString('hex');
    await db.execute(
      `INSERT INTO password_resets (user_id, token_hash, expires_at)
       VALUES (?, ?, NOW() + INTERVAL '${RESET_MINUTES} minutes')`,
      [user.user_id, hashToken(token)]
    );

    await sendResetEmail(user.email, user.full_name, `${clientUrl()}/reset-password?token=${token}`);
    return res.json(reply);
  } catch (error) {
    console.error('Forgot password error:', error.message);
    return res.status(500).json({ message: 'Could not send the reset email. Please try again later.' });
  }
};

// -- POST /api/auth/reset-password  { token, password } ----------------------
exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) return res.status(400).json({ message: 'Token and new password are required.' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' });

    await ensureTable();
    const [rows] = await db.execute(
      'SELECT reset_id, user_id FROM password_resets WHERE token_hash = ? AND used = 0 AND expires_at > NOW()',
      [hashToken(String(token))]
    );
    if (!rows.length) {
      return res.status(400).json({ message: 'This reset link is invalid or has expired. Please request a new one.' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    await db.execute('UPDATE users SET password_hash = ? WHERE user_id = ?', [password_hash, rows[0].user_id]);
    // Invalidate this and any other open links for the account
    await db.execute('UPDATE password_resets SET used = 1 WHERE user_id = ?', [rows[0].user_id]);

    return res.json({ message: 'Your password has been changed. You can log in now.' });
  } catch (error) {
    console.error('Reset password error:', error.message);
    return res.status(500).json({ message: 'Could not reset the password. Please try again.' });
  }
};
