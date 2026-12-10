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

module.exports = router;
