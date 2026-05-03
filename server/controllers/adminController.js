const db = require('../config/db');

// ─── DASHBOARD STATS ────────────────────────────────────────────────────────
exports.getDashboardStats = async (req, res) => {
  try {
    const [[{ totalUsers }]]     = await db.execute('SELECT COUNT(*) AS totalUsers FROM users WHERE role = "User"');
    const [[{ activeMatches }]]  = await db.execute('SELECT COUNT(*) AS activeMatches FROM matches');
    const [[{ messagestoday }]]  = await db.execute('SELECT COUNT(*) AS messagestoday FROM messages WHERE DATE(sent_at) = CURDATE()');
    const [[{ pendingReports }]] = await db.execute('SELECT COUNT(*) AS pendingReports FROM reports WHERE status = "Pending"');
    const [[{ pendingUsers }]]   = await db.execute('SELECT COUNT(*) AS pendingUsers FROM users WHERE role = "User" AND status = "Pending"');

    const [statusRows] = await db.execute(`SELECT status, COUNT(*) AS count FROM users WHERE role = 'User' GROUP BY status`);
    const accountStatus = { Pending: 0, Active: 0, Frozen: 0, Suspended: 0, Banned: 0 };
    statusRows.forEach(r => { accountStatus[r.status] = r.count; });

    const [[{ todayMatches }]] = await db.execute('SELECT COUNT(*) AS todayMatches FROM matches WHERE DATE(created_at) = CURDATE()');
    const [[{ weekMatches }]]  = await db.execute('SELECT COUNT(*) AS weekMatches FROM matches WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
    const [[{ likeCount }]]    = await db.execute('SELECT COUNT(*) AS likeCount FROM interactions WHERE action_type = "Like"');
    const matchRate = likeCount > 0 ? Math.round((activeMatches / likeCount) * 100) : 0;

    const [reportRows] = await db.execute(`SELECT status, COUNT(*) AS count FROM reports GROUP BY status`);
    const reportStats = { Pending: 0, Resolved: 0 };
    reportRows.forEach(r => { reportStats[r.status] = r.count; });

    const [recentRegs] = await db.execute(`
      SELECT u.full_name, u.created_at AS event_time, 'New user registration' AS event_type
      FROM users u WHERE u.role = 'User' ORDER BY u.created_at DESC LIMIT 5
    `);
    const [recentReports] = await db.execute(`
      SELECT u.full_name, r.created_at AS event_time, 'Reported inappropriate content' AS event_type
      FROM reports r JOIN users u ON r.reporter_id = u.user_id ORDER BY r.created_at DESC LIMIT 5
    `);
    const recentActivity = [...recentRegs, ...recentReports]
      .sort((a, b) => new Date(b.event_time) - new Date(a.event_time)).slice(0, 10);

    const [growthRows] = await db.execute(`
      SELECT DATE(created_at) AS day, COUNT(*) AS count FROM users
      WHERE role = 'User' AND created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      GROUP BY DATE(created_at) ORDER BY day ASC
    `);

    res.json({
      totalUsers, activeMatches, messagestoday, pendingReports, pendingUsers,
      accountStatus,
      matchStats: { total: activeMatches, today: todayMatches, thisWeek: weekMatches, matchRate },
      reportStats, recentActivity, userGrowth: growthRows, avgResponseHours: 0,
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: 'Failed to load dashboard stats', detail: err.message });
  }
};

// ─── USER MANAGEMENT ────────────────────────────────────────────────────────
exports.getAllUsers = async (req, res) => {
  try {
    const { search = '', status = '', page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let where = 'WHERE u.role = "User"';
    const params = [];
    if (search) {
      where += ' AND (u.full_name LIKE ? OR u.email LIKE ? OR p.university LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) { where += ' AND u.status = ?'; params.push(status); }

    const [[{ total }]] = await db.execute(
      `SELECT COUNT(*) AS total FROM users u LEFT JOIN profiles p ON u.user_id = p.user_id ${where}`, params
    );
    const [users] = await db.execute(
      `SELECT u.user_id, u.full_name, u.email, u.gender, u.status, u.is_verified, u.created_at,
              COALESCE(p.age, 0) AS age, COALESCE(p.major, '') AS major,
              COALESCE(p.university, '') AS university, COALESCE(p.profile_picture, '') AS profile_picture,
              COALESCE(p.batch_year, '') AS batch_year, COALESCE(p.bio, '') AS bio
       FROM users u LEFT JOIN profiles p ON u.user_id = p.user_id
       ${where} ORDER BY u.created_at DESC LIMIT ${parseInt(limit)} OFFSET ${offset}`, params
    );
    res.json({ users, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Failed to fetch users', detail: err.message });
  }
};

exports.getUserById = async (req, res) => {
  try {
    const { userId } = req.params;
    const [rows] = await db.execute(
      `SELECT u.user_id, u.full_name, u.email, u.gender, u.status, u.is_verified, u.created_at,
              COALESCE(p.age, 0) AS age, COALESCE(p.major, '') AS major,
              COALESCE(p.university, '') AS university, COALESCE(p.profile_picture, '') AS profile_picture,
              COALESCE(p.batch_year, '') AS batch_year, COALESCE(p.bio, '') AS bio,
              COALESCE(p.interests, '') AS interests
       FROM users u LEFT JOIN profiles p ON u.user_id = p.user_id
       WHERE u.user_id = ? AND u.role = 'User'`, [userId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    const [[{ matchCount }]] = await db.execute(
      'SELECT COUNT(*) AS matchCount FROM matches WHERE user_one_id = ? OR user_two_id = ?', [userId, userId]
    );
    const [[{ reportCount }]] = await db.execute(
      'SELECT COUNT(*) AS reportCount FROM reports WHERE reported_id = ?', [userId]
    );
    res.json({ ...rows[0], matchCount, reportCount });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user', detail: err.message });
  }
};

// FIX: Pending status allowed so admin can approve/reject registrations
exports.updateUserStatus = async (req, res) => {
  try {
    const { userId } = req.params;
    const { status } = req.body;
    const allowed = ['Pending', 'Active', 'Frozen', 'Suspended', 'Banned'];
    if (!allowed.includes(status)) return res.status(400).json({ error: 'Invalid status' });

    await db.execute('UPDATE users SET status = ? WHERE user_id = ? AND role = "User"', [status, userId]);

    const messages = {
      Pending:   'Your account is under review.',
      Active:    'Your account has been approved! Welcome to UniMatch! 🎉',
      Frozen:    'Your account has been temporarily frozen by an administrator.',
      Suspended: 'Your account has been suspended. Please contact support.',
      Banned:    'Your account has been permanently banned due to policy violations.',
    };
    await db.execute(
      'INSERT INTO notifications (user_id, type, content) VALUES (?, "System", ?)',
      [userId, messages[status]]
    );
    res.json({ success: true, message: `User status updated to ${status}` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user status', detail: err.message });
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;
    await db.execute('DELETE FROM users WHERE user_id = ? AND role = "User"', [userId]);
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user', detail: err.message });
  }
};

// ─── REPORT MANAGEMENT ──────────────────────────────────────────────────────
exports.getAllReports = async (req, res) => {
  try {
    const { status = '', page = 1, limit = 10 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let where = '';
    const params = [];
    if (status === 'Pending' || status === 'Resolved') { where = 'WHERE r.status = ?'; params.push(status); }

    const [[{ total }]] = await db.execute(`SELECT COUNT(*) AS total FROM reports r ${where}`, params);
    const [reports] = await db.execute(
      `SELECT r.report_id, r.reason_type, r.description, r.status, r.created_at,
              ur.user_id AS reporter_id, ur.full_name AS reporter_name,
              COALESCE(pr.profile_picture, '') AS reporter_picture, COALESCE(pr.university, '') AS reporter_university,
              ud.user_id AS reported_id, ud.full_name AS reported_name,
              COALESCE(pd.profile_picture, '') AS reported_picture, COALESCE(pd.university, '') AS reported_university,
              ud.status AS reported_user_status
       FROM reports r
       JOIN users ur ON r.reporter_id = ur.user_id JOIN users ud ON r.reported_id = ud.user_id
       LEFT JOIN profiles pr ON pr.user_id = ur.user_id LEFT JOIN profiles pd ON pd.user_id = ud.user_id
       ${where} ORDER BY r.created_at DESC LIMIT ${parseInt(limit)} OFFSET ${offset}`, params
    );
    const [counts] = await db.execute(`SELECT status, COUNT(*) AS count FROM reports GROUP BY status`);
    const summary = { Pending: 0, Resolved: 0 };
    counts.forEach(c => { summary[c.status] = c.count; });
    res.json({ reports, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)), summary });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch reports', detail: err.message });
  }
};

// FIX: Added warn and suspend actions
exports.updateReportStatus = async (req, res) => {
  try {
    const { reportId } = req.params;
    const { status, action } = req.body;
    const allowedStatuses = ['Pending', 'Resolved'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ error: `Invalid status. Allowed: ${allowedStatuses.join(', ')}` });
    }
    await db.execute('UPDATE reports SET status = ? WHERE report_id = ?', [status, reportId]);

    if (action === 'ban' || action === 'suspend' || action === 'warn') {
      const [[report]] = await db.execute('SELECT reported_id FROM reports WHERE report_id = ?', [reportId]);
      if (report) {
        if (action === 'ban') {
          await db.execute('UPDATE users SET status = "Banned" WHERE user_id = ?', [report.reported_id]);
          await db.execute(
            'INSERT INTO notifications (user_id, type, content) VALUES (?, "System", ?)',
            [report.reported_id, 'Your account has been banned due to a verified policy violation.']
          );
        } else if (action === 'suspend') {
          await db.execute('UPDATE users SET status = "Suspended" WHERE user_id = ?', [report.reported_id]);
          await db.execute(
            'INSERT INTO notifications (user_id, type, content) VALUES (?, "System", ?)',
            [report.reported_id, 'Your account has been suspended due to a policy violation. Contact support to appeal.']
          );
        } else if (action === 'warn') {
          await db.execute(
            'INSERT INTO notifications (user_id, type, content) VALUES (?, "System", ?)',
            [report.reported_id, '⚠️ Warning: You have received an official warning from UniMatch admin for a reported community guideline violation.']
          );
        }
      }
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update report', detail: err.message });
  }
};

exports.getReportById = async (req, res) => {
  try {
    const { reportId } = req.params;
    const [rows] = await db.execute(
      `SELECT r.report_id, r.reason_type, r.description, r.status, r.created_at,
              ur.user_id AS reporter_id, ur.full_name AS reporter_name,
              COALESCE(pr.profile_picture, '') AS reporter_picture, COALESCE(pr.university, '') AS reporter_university,
              ud.user_id AS reported_id, ud.full_name AS reported_name,
              COALESCE(pd.profile_picture, '') AS reported_picture, COALESCE(pd.university, '') AS reported_university,
              ud.status AS reported_user_status
       FROM reports r
       JOIN users ur ON r.reporter_id = ur.user_id JOIN users ud ON r.reported_id = ud.user_id
       LEFT JOIN profiles pr ON pr.user_id = ur.user_id LEFT JOIN profiles pd ON pd.user_id = ud.user_id
       WHERE r.report_id = ?`, [reportId]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Report not found' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch report', detail: err.message });
  }
};
