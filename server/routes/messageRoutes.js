const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { protect } = require('../middleware/authMiddleware');

/**
 * GET /api/messages/:matchId
 * Fetch all messages for a given match (both users must be part of it)
 */
router.get('/unread-count', protect, async (req, res) => {
  try {
    const me = req.user.id;
    const [rows] = await db.execute(
      'SELECT COUNT(*) AS count FROM messages msg JOIN matches m ON m.match_id = msg.match_id WHERE (m.user_one_id = ? OR m.user_two_id = ?) AND msg.sender_id != ? AND msg.is_read = 0',
      [me, me, me]
    );
    res.json({ count: Number(rows[0].count) });
  } catch (error) {
    console.error('Unread count error:', error);
    res.status(500).json({ error: 'Failed to count messages' });
  }
});

router.get('/:matchId', protect, async (req, res) => {
  try {
    const userId  = req.user.id;
    const { matchId } = req.params;

    // Security check: verify user is part of this match
    const [matchCheck] = await db.execute(
      'SELECT match_id FROM matches WHERE match_id = ? AND (user_one_id = ? OR user_two_id = ?)',
      [matchId, userId, userId]
    );
    if (matchCheck.length === 0)
      return res.status(403).json({ error: 'Access denied' });
    await db.execute(
      'UPDATE messages SET is_read = 1 WHERE match_id = ? AND sender_id != ? AND is_read = 0',
      [matchId, userId]
    );


    const [messages] = await db.execute(
      `SELECT message_id, sender_id, message_text, is_read, sent_at
       FROM messages
       WHERE match_id = ?
       ORDER BY sent_at ASC`,
      [matchId]
    );
    res.json(messages);
  } catch (error) {
    console.error('Fetch messages error:', error);
    res.status(500).json({ error: 'Failed to fetch messages' });
  }
});

/**
 * POST /api/messages/send
 * Send a new message — only allowed if match exists
 * FIX: changed notification insert from `notification_type` to `type` (correct column name)
 */
router.post('/send', protect, async (req, res) => {
  const { matchId, messageText } = req.body;
  const senderId = req.user.id;

  if (!messageText?.trim())
    return res.status(400).json({ error: 'Message text is required' });

  try {
    // Security: verify sender is part of this match
    const [matchCheck] = await db.execute(
      'SELECT match_id, user_one_id, user_two_id FROM matches WHERE match_id = ? AND (user_one_id = ? OR user_two_id = ?)',
      [matchId, senderId, senderId]
    );
    if (matchCheck.length === 0)
      return res.status(403).json({ error: 'Access denied' });

    const [result] = await db.execute(
      'INSERT INTO messages (match_id, sender_id, message_text) VALUES (?, ?, ?)',
      [matchId, senderId, messageText.trim()]
    );

    // Determine the receiver and create a notification
    const match = matchCheck[0];
    const receiverId = match.user_one_id === senderId ? match.user_two_id : match.user_one_id;

    // FIX: use `type` not `notification_type` — matches the actual DB schema
    await db.execute(
      'INSERT INTO notifications (user_id, type, content) VALUES (?, "Message", ?)',
      [receiverId, 'You have a new message.']
    );

    const [newMsg] = await db.execute(
      'SELECT * FROM messages WHERE message_id = ?', [result.insertId]
    );
    res.status(201).json(newMsg[0]);
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({ error: 'Failed to send message' });
  }
});

// ── Typing indicator ─────────────────────────────────────────────────────────
// Stored in the database (not memory) because Vercel runs many short-lived
// server instances that don't share memory.
const TYPING_SECONDS = 5;
let typingReady;
const ensureTypingTable = () => (typingReady ||= db.execute(`CREATE TABLE IF NOT EXISTS typing_status (
    match_id INT NOT NULL REFERENCES matches ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (match_id, user_id))`)
  .catch(err => { typingReady = null; throw err; }));

const isInMatch = async (matchId, userId) => {
  const [rows] = await db.execute(
    'SELECT match_id FROM matches WHERE match_id = ? AND (user_one_id = ? OR user_two_id = ?)',
    [matchId, userId, userId]
  );
  return rows.length > 0;
};

/**
 * POST /api/messages/:matchId/typing  { typing: true|false }
 * Called by the client while the user is typing (and with false after sending)
 */
router.post('/:matchId/typing', protect, async (req, res) => {
  try {
    const { matchId } = req.params;
    const me = req.user.id;
    if (!(await isInMatch(matchId, me))) return res.status(403).json({ error: 'Access denied' });
    await ensureTypingTable();
    if (req.body.typing === false) {
      await db.execute('DELETE FROM typing_status WHERE match_id = ? AND user_id = ?', [matchId, me]);
    } else {
      await db.execute(
        `INSERT INTO typing_status (match_id, user_id, updated_at) VALUES (?, ?, NOW())
         ON CONFLICT (match_id, user_id) DO UPDATE SET updated_at = NOW()`,
        [matchId, me]
      );
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Typing update error:', error.message);
    res.status(500).json({ error: 'Failed to update typing status' });
  }
});

/**
 * GET /api/messages/:matchId/typing  →  { typing: boolean }
 * True if the OTHER person typed within the last few seconds
 */
router.get('/:matchId/typing', protect, async (req, res) => {
  try {
    const { matchId } = req.params;
    const me = req.user.id;
    if (!(await isInMatch(matchId, me))) return res.status(403).json({ error: 'Access denied' });
    await ensureTypingTable();
    const [rows] = await db.execute(
      `SELECT user_id FROM typing_status
       WHERE match_id = ? AND user_id != ? AND updated_at > NOW() - INTERVAL '${TYPING_SECONDS} seconds'`,
      [matchId, me]
    );
    res.json({ typing: rows.length > 0 });
  } catch (error) {
    console.error('Typing check error:', error.message);
    res.status(500).json({ error: 'Failed to check typing status' });
  }
});

// -- Typing indicator ----------------------------------------------------------
// Stored in the database (not memory) because Vercel runs many short-lived
// server instances that don't share memory.
const TYPING_SECONDS = 5;
let typingReady;
const ensureTypingTable = () => (typingReady ||= db.execute(`CREATE TABLE IF NOT EXISTS typing_status (
    match_id INT NOT NULL REFERENCES matches ON DELETE CASCADE,
    user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (match_id, user_id))`)
  .catch(err => { typingReady = null; throw err; }));

const isInMatch = async (matchId, userId) => {
  const [rows] = await db.execute(
    'SELECT match_id FROM matches WHERE match_id = ? AND (user_one_id = ? OR user_two_id = ?)',
    [matchId, userId, userId]
  );
  return rows.length > 0;
};

/**
 * POST /api/messages/:matchId/typing  { typing: true|false }
 * Called by the client while the user is typing (and with false after sending)
 */
router.post('/:matchId/typing', protect, async (req, res) => {
  try {
    const { matchId } = req.params;
    const me = req.user.id;
    if (!(await isInMatch(matchId, me))) return res.status(403).json({ error: 'Access denied' });
    await ensureTypingTable();
    if (req.body.typing === false) {
      await db.execute('DELETE FROM typing_status WHERE match_id = ? AND user_id = ?', [matchId, me]);
    } else {
      await db.execute(
        `INSERT INTO typing_status (match_id, user_id, updated_at) VALUES (?, ?, NOW())
         ON CONFLICT (match_id, user_id) DO UPDATE SET updated_at = NOW()`,
        [matchId, me]
      );
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Typing update error:', error.message);
    res.status(500).json({ error: 'Failed to update typing status' });
  }
});

/**
 * GET /api/messages/:matchId/typing  →  { typing: boolean }
 * True if the OTHER person typed within the last few seconds
 */
router.get('/:matchId/typing', protect, async (req, res) => {
  try {
    const { matchId } = req.params;
    const me = req.user.id;
    if (!(await isInMatch(matchId, me))) return res.status(403).json({ error: 'Access denied' });
    await ensureTypingTable();
    const [rows] = await db.execute(
      `SELECT user_id FROM typing_status
       WHERE match_id = ? AND user_id != ? AND updated_at > NOW() - INTERVAL '${TYPING_SECONDS} seconds'`,
      [matchId, me]
    );
    res.json({ typing: rows.length > 0 });
  } catch (error) {
    console.error('Typing check error:', error.message);
    res.status(500).json({ error: 'Failed to check typing status' });
  }
});

module.exports = router;
