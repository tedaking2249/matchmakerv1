const crypto = require('crypto');
const db     = require('../config/db');
const { sendMail } = require('../config/mailer');
const { otpEmail } = require('../utils/emailTemplates');

const OTP_MINUTES      = 10;  // code lifetime
const VERIFIED_MINUTES = 30;  // time allowed to finish registration after verifying
const MAX_ATTEMPTS     = 5;   // wrong guesses before the code is burned
const RESEND_SECONDS   = 60;  // minimum gap between codes

let ready;
const ensureTable = () => (ready ||= db.execute(`CREATE TABLE IF NOT EXISTS email_otps (
    email VARCHAR(255) PRIMARY KEY,
    code_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INT DEFAULT 0,
    verify_token_hash VARCHAR(64),
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`)
  .catch(err => { ready = null; throw err; }));

const sha256 = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const normalize = (email) => String(email || '').trim().toLowerCase();
const isEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

// -- POST /api/auth/send-otp  { email } --------------------------------------
exports.sendOtp = async (req, res) => {
  try {
    const email = normalize(req.body.email);
    if (!isEmail(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });

    await ensureTable();
    const [existing] = await db.execute('SELECT user_id FROM users WHERE email = ?', [email]);
    if (existing.length) return res.status(400).json({ message: 'An account with this email already exists.' });

    const [recent] = await db.execute(
      `SELECT email FROM email_otps WHERE email = ? AND created_at > NOW() - INTERVAL '${RESEND_SECONDS} seconds'`,
      [email]
    );
    if (recent.length) {
      return res.status(429).json({ message: `Please wait ${RESEND_SECONDS} seconds before requesting another code.` });
    }

    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    await db.execute(
      `INSERT INTO email_otps (email, code_hash, expires_at, attempts, verify_token_hash, verified_at, created_at)
       VALUES (?, ?, NOW() + INTERVAL '${OTP_MINUTES} minutes', 0, NULL, NULL, NOW())
       ON CONFLICT (email) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at,
         attempts = 0, verify_token_hash = NULL, verified_at = NULL, created_at = NOW()`,
      [email, sha256(code)]
    );

    await sendMail({ to: email, ...otpEmail(code, OTP_MINUTES) });
    return res.json({ message: `We sent a 6-digit code to ${email}.` });
  } catch (error) {
    console.error('Send OTP error:', error.message);
    return res.status(500).json({ message: 'Could not send the verification code. Please try again.' });
  }
};

// -- POST /api/auth/verify-otp  { email, code } -> { verification_token } -----
exports.verifyOtp = async (req, res) => {
  try {
    const email = normalize(req.body.email);
    const code  = String(req.body.code || '').trim();
    if (!email || !/^\d{6}$/.test(code)) return res.status(400).json({ message: 'Enter the 6-digit code from your email.' });

    await ensureTable();
    const [rows] = await db.execute(
      'SELECT code_hash, attempts, expires_at > NOW() AS alive FROM email_otps WHERE email = ?',
      [email]
    );
    const row = rows[0];
    if (!row || !row.alive || row.attempts >= MAX_ATTEMPTS) {
      return res.status(400).json({ message: 'This code has expired. Please request a new one.' });
    }
    if (row.code_hash !== sha256(code)) {
      await db.execute('UPDATE email_otps SET attempts = attempts + 1 WHERE email = ?', [email]);
      const left = MAX_ATTEMPTS - row.attempts - 1;
      return res.status(400).json({
        message: left > 0 ? `Incorrect code. ${left} attempt${left === 1 ? '' : 's'} left.` : 'Too many wrong attempts. Please request a new code.',
      });
    }

    const token = crypto.randomBytes(32).toString('hex');
    await db.execute(
      'UPDATE email_otps SET verify_token_hash = ?, verified_at = NOW() WHERE email = ?',
      [sha256(token), email]
    );
    return res.json({ message: 'Email verified.', verification_token: token });
  } catch (error) {
    console.error('Verify OTP error:', error.message);
    return res.status(500).json({ message: 'Could not verify the code. Please try again.' });
  }
};

// Used by register: true if this email was verified with this token recently
exports.checkVerification = async (email, token) => {
  if (!token) return false;
  await ensureTable();
  const [rows] = await db.execute(
    `SELECT email FROM email_otps WHERE email = ? AND verify_token_hash = ?
       AND verified_at > NOW() - INTERVAL '${VERIFIED_MINUTES} minutes'`,
    [normalize(email), sha256(token)]
  );
  return rows.length > 0;
};

exports.clearVerification = (email) =>
  db.execute('DELETE FROM email_otps WHERE email = ?', [normalize(email)]);
