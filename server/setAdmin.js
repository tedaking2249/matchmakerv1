require('dotenv').config();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./config/db');

const NEW_EMAIL = 'tewodrosh92@gmail.com';
const OLD_EMAIL = 'admin@unimatch.com';

(async () => {
  const password = process.env.ADMIN_PASSWORD || '';
  if (password.length < 10) throw new Error('Set ADMIN_PASSWORD (at least 10 characters) first.');
  const hash = await bcrypt.hash(password, 10);

  const [same] = await db.execute('SELECT user_id FROM users WHERE email = ?', [NEW_EMAIL]);
  const [old] = await db.execute('SELECT user_id FROM users WHERE email = ?', [OLD_EMAIL]);
  const [anyAdmin] = await db.execute("SELECT user_id FROM users WHERE role = 'Admin' ORDER BY user_id LIMIT 1");

  let id;
  if (same.length) {
    id = same[0].user_id;
  } else if (old.length || anyAdmin.length) {
    id = (old[0] || anyAdmin[0]).user_id;
  }

  if (id) {
    await db.execute(
      "UPDATE users SET email = ?, password_hash = ?, role = 'Admin', status = 'Active', is_verified = 1 WHERE user_id = ?",
      [NEW_EMAIL, hash, id]
    );
    console.log('Updated admin account #' + id);
  } else {
    const [r] = await db.execute(
      "INSERT INTO users (full_name, email, password_hash, role, gender, status, is_verified) VALUES ('UniMatch Admin', ?, ?, 'Admin', 'Male', 'Active', 1)",
      [NEW_EMAIL, hash]
    );
    await db.execute(
      "INSERT INTO profiles (user_id, age, major, bio, university) VALUES (?, 25, 'Administration', 'UniMatch Platform Administrator', 'UniMatch HQ')",
      [r.insertId]
    );
    console.log('Created admin account #' + r.insertId);
  }

  // If a different old sample admin still exists, make its password unusable
  const [leftover] = await db.execute('SELECT user_id FROM users WHERE email = ? AND user_id != ?', [OLD_EMAIL, id || -1]);
  for (const u of leftover) {
    const dead = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
    await db.execute('UPDATE users SET password_hash = ? WHERE user_id = ?', [dead, u.user_id]);
    console.log('Locked old sample admin #' + u.user_id);
  }

  console.log('Done. Log in with ' + NEW_EMAIL);
  process.exit(0);
})().catch(e => { console.error('Error:', e.message); process.exit(1); });
