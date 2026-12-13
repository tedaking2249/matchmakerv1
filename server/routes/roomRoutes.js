const express = require('express');
const db = require('../config/db');
const { protect } = require('../middleware/authMiddleware');
const { seal, open } = require('../config/messageCrypto');
const { mediaProblem } = require('../config/mediaLinks');

const router = express.Router();
const CATEGORIES = ['University', 'Community', 'Study', 'Hobby', 'Other'];

let ready;
const ensureTables = () => (ready ||= (async () => {
  await db.execute(`CREATE TABLE IF NOT EXISTS rooms (
    room_id SERIAL PRIMARY KEY, name VARCHAR(60) UNIQUE NOT NULL, category VARCHAR(30) NOT NULL,
    description VARCHAR(200), created_by INT REFERENCES users ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`);
  await db.execute(`CREATE TABLE IF NOT EXISTS room_messages (
    message_id SERIAL PRIMARY KEY, room_id INT NOT NULL REFERENCES rooms ON DELETE CASCADE,
    sender_id INT NOT NULL REFERENCES users ON DELETE CASCADE, message_text TEXT NOT NULL,
    sent_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`);
  await db.execute('ALTER TABLE room_messages ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ');
})().catch(err => { ready = null; throw err; }));

// Only logged-in, active accounts can use rooms
const handle = (fn) => async (req, res) => {
  try {
    await ensureTables();
    const [users] = await db.execute('SELECT role, status FROM users WHERE user_id = ?', [req.user.id]);
    if (!users.length || users[0].status !== 'Active') return res.status(403).json({ error: 'Your account cannot use chat rooms.' });
    await fn(req, res, users[0].role === 'Admin');
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A room with that name already exists.' });
    console.error('Room error:', error.message);
    res.status(500).json({ error: 'Something went wrong.' });
  }
};

// Finds the room and says whether this person may manage it
async function findRoom(req, res, isAdmin) {
  const id = parseInt(req.params.id, 10) || 0;
  const [rooms] = await db.execute('SELECT room_id, created_by FROM rooms WHERE room_id = ?', [id]);
  if (!rooms.length) { res.status(404).json({ error: 'This room no longer exists.' }); return null; }
  return { id, manage: isAdmin || rooms[0].created_by === req.user.id };
}

router.get('/', protect, handle(async (req, res, isAdmin) => {
  const [rooms] = await db.execute(`SELECT r.room_id, r.name, r.category, r.description, r.created_by,
    (SELECT COUNT(*) FROM room_messages m WHERE m.room_id = r.room_id) AS messages
    FROM rooms r ORDER BY r.category, r.name`);
  res.json(rooms.map(r => ({ ...r, canManage: isAdmin || r.created_by === req.user.id })));
}));

router.post('/', protect, handle(async (req, res, isAdmin) => {
  const name = String(req.body.name || '').trim();
  const category = CATEGORIES.includes(req.body.category) ? req.body.category : 'Other';
  if (name.length < 3 || name.length > 60) return res.status(400).json({ error: 'Room name must be 3 to 60 characters.' });
  if (!isAdmin) {
    const [mine] = await db.execute('SELECT COUNT(*) AS count FROM rooms WHERE created_by = ?', [req.user.id]);
    if (Number(mine[0].count) >= 5) return res.status(400).json({ error: 'You can create up to 5 rooms.' });
  }
  await db.execute('INSERT INTO rooms (name, category, description, created_by) VALUES (?, ?, ?, ?)',
    [name, category, String(req.body.description || '').slice(0, 200), req.user.id]);
  res.status(201).json({ success: true });
}));

router.delete('/:id', protect, handle(async (req, res, isAdmin) => {
  const room = await findRoom(req, res, isAdmin);
  if (!room) return;
  if (!room.manage) return res.status(403).json({ error: 'Not allowed' });
  await db.execute('DELETE FROM rooms WHERE room_id = ?', [room.id]);
  res.json({ success: true });
}));

router.get('/:id/messages', protect, handle(async (req, res, isAdmin) => {
  const room = await findRoom(req, res, isAdmin);
  if (!room) return;
  const [rows] = await db.execute(`SELECT m.message_id, m.sender_id, m.message_text, u.full_name, m.edited_at
    FROM room_messages m JOIN users u ON u.user_id = m.sender_id
    WHERE m.room_id = ? ORDER BY m.message_id DESC LIMIT 100`, [room.id]);
  res.json(rows.reverse().map(m => ({ ...m, message_text: open(m.message_text), mine: m.sender_id === req.user.id, canDelete: room.manage || m.sender_id === req.user.id })));
}));

router.post('/:id/messages', protect, handle(async (req, res, isAdmin) => {
  const room = await findRoom(req, res, isAdmin);
  if (!room) return;
  const text = String(req.body.text || '').trim();
  if (!text || text.length > 1000) return res.status(400).json({ error: 'Messages must be 1 to 1000 characters.' });
  const mediaBad = mediaProblem(text);
  if (mediaBad) return res.status(400).json({ error: mediaBad });
  await db.execute('INSERT INTO room_messages (room_id, sender_id, message_text) VALUES (?, ?, ?)', [room.id, req.user.id, seal(text)]);
  res.status(201).json({ success: true });
}));

// Clear the whole chat
router.delete('/:id/messages', protect, handle(async (req, res, isAdmin) => {
  const room = await findRoom(req, res, isAdmin);
  if (!room) return;
  if (!room.manage) return res.status(403).json({ error: 'Not allowed' });
  await db.execute('DELETE FROM room_messages WHERE room_id = ?', [room.id]);
  res.json({ success: true });
}));

// Delete one message
router.delete('/:id/messages/:messageId', protect, handle(async (req, res, isAdmin) => {
  const room = await findRoom(req, res, isAdmin);
  if (!room) return;
  const id = parseInt(req.params.messageId, 10) || 0;
  const [rows] = await db.execute('SELECT sender_id FROM room_messages WHERE message_id = ? AND room_id = ?', [id, room.id]);
  if (!rows.length) return res.status(404).json({ error: 'Message not found' });
  if (!room.manage && rows[0].sender_id !== req.user.id) return res.status(403).json({ error: 'Not allowed' });
  await db.execute('DELETE FROM room_messages WHERE message_id = ?', [id]);
  res.json({ success: true });
}));

// Edit your own message
router.put('/:id/messages/:messageId', protect, handle(async (req, res, isAdmin) => {
  const room = await findRoom(req, res, isAdmin);
  if (!room) return;
  const text = String(req.body.text || '').trim();
  if (!text || text.length > 1000) return res.status(400).json({ error: 'Messages must be 1 to 1000 characters.' });
  if (text.startsWith('[img]') || text.startsWith('[audio]')) return res.status(400).json({ error: 'Photos and voice messages cannot be edited.' });
  const id = parseInt(req.params.messageId, 10) || 0;
  const [result] = await db.execute(
    'UPDATE room_messages SET message_text = ?, edited_at = NOW() WHERE message_id = ? AND room_id = ? AND sender_id = ?',
    [seal(text), id, room.id, req.user.id]
  );
  if (!result.affectedRows) return res.status(404).json({ error: 'Message not found' });
  res.json({ success: true });
}));

module.exports = router;
