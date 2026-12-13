const express = require('express');
const db = require('../config/db');
const { protect } = require('../middleware/authMiddleware');
const { seal, open } = require('../config/messageCrypto');
const { mediaProblem } = require('../config/mediaLinks');

const router = express.Router();

let ready;
const ensureTables = () => (ready ||= (async () => {
  await db.execute(`CREATE TABLE IF NOT EXISTS announcements (
    announcement_id SERIAL PRIMARY KEY, title VARCHAR(100) NOT NULL, body VARCHAR(1000) NOT NULL,
    event_date VARCHAR(10), created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`);
  await db.execute(`CREATE TABLE IF NOT EXISTS admin_messages (
    message_id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
    from_admin SMALLINT NOT NULL, message_text VARCHAR(1000) NOT NULL, is_read SMALLINT DEFAULT 0,
    sent_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`);
  await db.execute('ALTER TABLE admin_messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ');
  await db.execute('ALTER TABLE admin_messages ALTER COLUMN message_text TYPE TEXT');
})().catch(err => { ready = null; throw err; }));

const handle = (fn, adminOnly) => async (req, res) => {
  try {
    await ensureTables();
    const [me] = await db.execute('SELECT role FROM users WHERE user_id = ?', [req.user.id]);
    const isAdmin = me[0]?.role === 'Admin';
    if (!me.length || (adminOnly && !isAdmin)) return res.status(403).json({ error: 'Not allowed' });
    await fn(req, res, isAdmin);
  } catch (error) {
    console.error('News error:', error.message);
    res.status(500).json({ error: 'Something went wrong.' });
  }
};

router.get('/announcements', protect, handle(async (req, res) => {
  const [rows] = await db.execute('SELECT * FROM announcements ORDER BY announcement_id DESC LIMIT 50');
  res.json(rows);
}));

router.post('/announcements', protect, handle(async (req, res) => {
  const title = String(req.body.title || '').trim().slice(0, 100);
  const body = String(req.body.body || '').trim().slice(0, 1000);
  if (!title || !body) return res.status(400).json({ error: 'Title and details are required.' });
  await db.execute('INSERT INTO announcements (title, body, event_date) VALUES (?, ?, ?)',
    [title, body, String(req.body.event_date || '').slice(0, 10)]);
  // Alert every registered user
  await db.execute("INSERT INTO notifications (user_id, type, content) SELECT user_id, 'System', ? FROM users WHERE role = 'User'",
    ['Announcement: ' + title]);
  res.status(201).json({ success: true });
}, true));

router.delete('/announcements/:id', protect, handle(async (req, res) => {
  await db.execute('DELETE FROM announcements WHERE announcement_id = ?', [parseInt(req.params.id, 10) || 0]);
  res.json({ success: true });
}, true));

// Admin: everyone registered, people with unread replies first
router.get('/users', protect, handle(async (req, res) => {
  const term = '%' + String(req.query.search || '') + '%';
  const [rows] = await db.execute(`SELECT u.user_id, u.full_name, u.email,
    (SELECT COUNT(*) FROM admin_messages m WHERE m.user_id = u.user_id AND m.from_admin = 0 AND m.is_read = 0) AS unread
    FROM users u WHERE u.role = 'User' AND (u.full_name LIKE ? OR u.email LIKE ?)
    ORDER BY unread DESC, u.full_name LIMIT 200`, [term, term]);
  res.json(rows);
}, true));

// A user can only open their own conversation; the admin can open anyone's
const threadOwner = (req, isAdmin) => (isAdmin ? parseInt(req.params.userId, 10) || 0 : req.user.id);

router.get('/messages/:userId', protect, handle(async (req, res, isAdmin) => {
  const owner = threadOwner(req, isAdmin);
  await db.execute('UPDATE admin_messages SET is_read = 1 WHERE user_id = ? AND from_admin = ?', [owner, isAdmin ? 0 : 1]);
  const [rows] = await db.execute('SELECT message_id, from_admin, message_text, edited_at FROM admin_messages WHERE user_id = ? ORDER BY message_id DESC LIMIT 100', [owner]);
  res.json(rows.reverse().map(m => ({ ...m, message_text: open(m.message_text), mine: Boolean(m.from_admin) === isAdmin })));
}));

router.post('/messages/:userId', protect, handle(async (req, res, isAdmin) => {
  const owner = threadOwner(req, isAdmin);
  const text = String(req.body.text || '').trim().slice(0, 1000);
  if (!text) return res.status(400).json({ error: 'Write a message first.' });
  const mediaBad = mediaProblem(text);
  if (mediaBad) return res.status(400).json({ error: mediaBad });
  const [target] = await db.execute('SELECT user_id FROM users WHERE user_id = ?', [owner]);
  if (!target.length) return res.status(404).json({ error: 'User not found' });
  await db.execute('INSERT INTO admin_messages (user_id, from_admin, message_text) VALUES (?, ?, ?)', [owner, isAdmin ? 1 : 0, seal(text)]);
  if (isAdmin) await db.execute("INSERT INTO notifications (user_id, type, content) VALUES (?, 'System', ?)", [owner, 'You have a new message from the Admin. Tap to read and reply.']);
  res.status(201).json({ success: true });
}));

// Edit your own message in the admin chat
router.put('/messages/:userId/:messageId', protect, handle(async (req, res, isAdmin) => {
  const owner = threadOwner(req, isAdmin);
  const text = String(req.body.text || '').trim().slice(0, 1000);
  if (!text) return res.status(400).json({ error: 'Write a message first.' });
  if (text.startsWith('[img]') || text.startsWith('[audio]')) return res.status(400).json({ error: 'Photos and voice messages cannot be edited.' });
  const [result] = await db.execute(
    'UPDATE admin_messages SET message_text = ?, edited_at = NOW() WHERE message_id = ? AND user_id = ? AND from_admin = ?',
    [seal(text), parseInt(req.params.messageId, 10) || 0, owner, isAdmin ? 1 : 0]
  );
  if (!result.affectedRows) return res.status(404).json({ error: 'Message not found' });
  res.json({ success: true });
}));

module.exports = router;
