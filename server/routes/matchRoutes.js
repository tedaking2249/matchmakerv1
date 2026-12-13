const express = require('express');
const router  = express.Router();
const db      = require('../config/db');
const { protect } = require('../middleware/authMiddleware');
const { open } = require('../config/messageCrypto');

/**
 * GET /api/matches/discovery
 */
// When a user has seen everyone, start over, but never show matched or blocked users
const FRESH_SEEN = 'SELECT receiver_id FROM interactions WHERE sender_id = ?';
const RECYCLE_SEEN = 'SELECT i.receiver_id FROM interactions i WHERE i.sender_id = ? AND EXISTS (SELECT 1 FROM interactions j WHERE j.sender_id = i.receiver_id AND j.receiver_id = i.sender_id AND j.action_type = i.action_type)';

router.get('/discovery', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const [userRecord] = await db.execute(
      'SELECT gender FROM users WHERE user_id = ?', [userId]
    );
    if (userRecord.length === 0)
      return res.status(404).json({ error: 'User not found' });

    const targetGender = userRecord[0].gender === 'Male' ? 'Female' : 'Male';

    let profiles = [];
    for (const recycle of [false, true]) {
    [profiles] = await db.execute(`
      SELECT
        u.user_id, u.full_name, u.gender,
        COALESCE(u.is_verified, 0)         AS is_verified,
        COALESCE(p.bio, '')                AS bio,
        COALESCE(p.profile_picture, '')    AS profile_picture,
        COALESCE(p.major, '')              AS major,
        COALESCE(p.age, 18)               AS age,
        COALESCE(p.interests, '')          AS interests,
        COALESCE(p.university, '')         AS university,
        COALESCE(p.batch_year, '1st Year') AS batch_year,
        COALESCE(p.is_online, 0)           AS is_online
      FROM users u
      JOIN profiles p ON u.user_id = p.user_id
      WHERE u.gender = ?
        AND u.user_id != ?
        AND u.user_id NOT IN (
          ${recycle ? RECYCLE_SEEN : FRESH_SEEN}
        )
        AND COALESCE(p.age, 18) BETWEEN ? AND ?
        AND COALESCE(p.university, '') LIKE ?
        AND COALESCE(p.batch_year, '1st Year') LIKE ?
      LIMIT 20
    `, [targetGender, userId, userId,
        parseInt(req.query.minAge, 10) || 18,
        parseInt(req.query.maxAge, 10) || 99,
        '%' + (req.query.university || '') + '%',
        '%' + (req.query.year || '') + '%']);
    if (profiles.length) break;
    }

    if (profiles.length > 0) {
      try {
        const ids = profiles.map(p => p.user_id);
        const placeholders = ids.map(() => '?').join(',');
        const [photoRows] = await db.execute(
          `SELECT user_id, url FROM photos WHERE user_id IN (${placeholders}) ORDER BY photo_id DESC`,
          ids
        );
        const byUser = new Map();
        for (const row of photoRows) {
          if (!byUser.has(row.user_id)) byUser.set(row.user_id, []);
          byUser.get(row.user_id).push(row.url);
        }
        for (const p of profiles) {
          const list = byUser.get(p.user_id) || [];
          if (p.profile_picture && !list.includes(p.profile_picture)) {
            list.unshift(p.profile_picture);
          } else if (p.profile_picture) {
            list.sort((a, b) => (b === p.profile_picture) - (a === p.profile_picture));
          }
          p.photos = list;
        }
      } catch {
        for (const p of profiles) {
          p.photos = p.profile_picture ? [p.profile_picture] : [];
        }
      }
    }

    res.json(profiles);
  } catch (error) {
    console.error('Discovery Error:', error.sqlMessage || error.message);
    res.status(500).json({ error: 'Discovery failed', detail: error.sqlMessage || error.message });
  }
});

/**
 * POST /api/matches/interaction
 * FIXED: ENUM only has 'Match','Message','System' — no 'Like'
 * Notification on like uses 'System' type instead
 */
router.post('/interaction', protect, async (req, res) => {
  const { receiverId, type } = req.body;
  const senderId = req.user.id;

  if (!receiverId || !type)
    return res.status(400).json({ error: 'receiverId and type are required' });

  try {
    const [prevRows] = await db.execute('SELECT action_type FROM interactions WHERE sender_id = ? AND receiver_id = ?', [senderId, receiverId]);
    // Record interaction (ignore duplicate)
    try {
      await db.execute(
        'INSERT INTO interactions (sender_id, receiver_id, action_type) VALUES (?, ?, ?) ON CONFLICT (sender_id, receiver_id) DO UPDATE SET action_type = EXCLUDED.action_type',
        [senderId, receiverId, type]
      );
    } catch (dupError) {
      if (dupError.code !== 'ER_DUP_ENTRY') throw dupError;
    }

    let isMutual = false;

    if (type === 'Like') {
      // Notify receiver using 'System' type (since 'Like' not in ENUM)
      try {
        if (prevRows[0]?.action_type === 'Like') throw new Error('already notified');
        await db.execute(
          `INSERT INTO notifications (user_id, type, content)
           VALUES (?, 'System', 'Someone liked your profile! 💜')`,
          [receiverId]
        );
      } catch (notifErr) {
        console.warn('Like notification failed:', notifErr.sqlMessage || notifErr.message);
      }

      // Check mutual
      const [check] = await db.execute(
        `SELECT interaction_id FROM interactions
         WHERE sender_id = ? AND receiver_id = ? AND action_type = 'Like'`,
        [receiverId, senderId]
      );
      isMutual = check.length > 0;

      if (isMutual) {
        // Create match
        try {
          await db.execute(
            'INSERT INTO matches (user_one_id, user_two_id) VALUES (?, ?)',
            [senderId, receiverId]
          );
        } catch (matchErr) {
          if (matchErr.code !== 'ER_DUP_ENTRY') throw matchErr;
        }

        // Match notifications for both users
        try {
          await db.execute(
            `INSERT INTO notifications (user_id, type, content)
             VALUES (?, 'Match', 'You have a new match! Start chatting now 💬')`,
            [senderId]
          );
          await db.execute(
            `INSERT INTO notifications (user_id, type, content)
             VALUES (?, 'Match', 'You have a new match! Start chatting now 💬')`,
            [receiverId]
          );
        } catch (notifErr) {
          console.warn('Match notification failed:', notifErr.sqlMessage || notifErr.message);
        }
      }
    }

    res.json({ success: true, isMutual });
  } catch (error) {
    console.error('Interaction Error:', error.sqlMessage || error.message);
    res.status(500).json({ error: 'Interaction failed', detail: error.sqlMessage || error.message });
  }
});

/**
 * GET /api/matches/check/:userId
 */
router.get('/check/:userId', protect, async (req, res) => {
  try {
    const myId = req.user.id;
    const otherId = req.params.userId;
    const [rows] = await db.execute(
      `SELECT match_id FROM matches
       WHERE (user_one_id = ? AND user_two_id = ?)
          OR (user_one_id = ? AND user_two_id = ?)`,
      [myId, otherId, otherId, myId]
    );
    res.json({ isMatched: rows.length > 0, match_id: rows[0]?.match_id || null });
  } catch (error) {
    res.status(500).json({ error: 'Failed to check match' });
  }
});

/**
 * GET /api/matches/my-matches
 */
router.get('/my-matches', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const [matches] = await db.execute(`
      SELECT
        m.match_id, m.created_at,
        CASE WHEN m.user_one_id = ? THEN m.user_two_id ELSE m.user_one_id END AS user_id,
        u.full_name,
        COALESCE(p.profile_picture, '') AS profile_picture,
        COALESCE(p.interests, '') AS interests
      FROM matches m
      JOIN users u ON u.user_id = CASE WHEN m.user_one_id = ? THEN m.user_two_id ELSE m.user_one_id END
      JOIN profiles p ON p.user_id = u.user_id
      WHERE m.user_one_id = ? OR m.user_two_id = ?
      ORDER BY m.created_at DESC
    `, [userId, userId, userId, userId]);
    res.json(matches);
  } catch (error) {
    console.error('My-Matches Error:', error.sqlMessage || error.message);
    res.status(500).json({ error: 'Failed to fetch matches' });
  }
});

/**
 * GET /api/matches/all
 */
router.get('/all', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const [matches] = await db.execute(`
      SELECT
        m.match_id,
        m.created_at AS matched_at,
        CASE WHEN m.user_one_id = ? THEN m.user_two_id ELSE m.user_one_id END AS user_id,
        u.full_name,
        COALESCE(p.profile_picture, '') AS profile_picture,
        COALESCE(p.major, '')           AS major,
        COALESCE(p.age, 0)              AS age,
        COALESCE(p.bio, '')             AS bio,
        COALESCE(p.interests, '')       AS interests,
        COALESCE(p.university, '')      AS university,
        COALESCE(p.batch_year, '')      AS batch_year,
        (SELECT msg.message_text FROM messages msg
         WHERE msg.match_id = m.match_id
         ORDER BY msg.sent_at DESC LIMIT 1) AS last_message,
        (SELECT msg.sent_at FROM messages msg
         WHERE msg.match_id = m.match_id
         ORDER BY msg.sent_at DESC LIMIT 1) AS last_message_time
      FROM matches m
      JOIN users u ON u.user_id = CASE WHEN m.user_one_id = ? THEN m.user_two_id ELSE m.user_one_id END
      JOIN profiles p ON p.user_id = u.user_id
      WHERE m.user_one_id = ? OR m.user_two_id = ?
      ORDER BY m.created_at DESC
    `, [userId, userId, userId, userId]);
    res.json(matches.map(x => { const t = open(x.last_message); return typeof t === 'string' && t.startsWith('[img]') ? { ...x, last_message: 'Photo' } : typeof t === 'string' && t.startsWith('[audio]') ? { ...x, last_message: 'Voice message' } : { ...x, last_message: t }; }));
  } catch (error) {
    console.error('All-Matches Error:', error.sqlMessage || error.message);
    res.status(500).json({ error: 'Failed to fetch matches' });
  }
});

/**
 * GET /api/matches/likes  (WHO_LIKED_ME)
 * People who liked me that I have not liked back and am not matched with
 */
router.get('/likes', protect, async (req, res) => {
  try {
    const me = req.user.id;
    const [rows] = await db.execute(`
      SELECT u.user_id, u.full_name,
        COALESCE(p.profile_picture, '') AS profile_picture,
        COALESCE(p.major, '')           AS major,
        COALESCE(p.age, 0)              AS age,
        COALESCE(p.bio, '')             AS bio,
        COALESCE(p.university, '')      AS university
      FROM interactions i
      JOIN users u ON u.user_id = i.sender_id
      JOIN profiles p ON p.user_id = u.user_id
      WHERE i.receiver_id = ? AND i.action_type = 'Like'
        AND NOT EXISTS (SELECT 1 FROM interactions j
                        WHERE j.sender_id = ? AND j.receiver_id = i.sender_id AND j.action_type = 'Like')
        AND NOT EXISTS (SELECT 1 FROM matches m
                        WHERE (m.user_one_id = ? AND m.user_two_id = i.sender_id)
                           OR (m.user_one_id = i.sender_id AND m.user_two_id = ?))
      ORDER BY i.interaction_id DESC
      LIMIT 100
    `, [me, me, me, me]);
    res.json(rows);
  } catch (error) {
    console.error('Likes error:', error.sqlMessage || error.message);
    res.status(500).json({ error: 'Failed to load likes' });
  }
});

module.exports = router;