require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const db      = require('./config/db');

const authRoutes         = require('./routes/authRoutes');
const matchRoutes        = require('./routes/matchRoutes');
const userRoutes         = require('./routes/userRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const messageRoutes      = require('./routes/messageRoutes');
const adminRoutes        = require('./routes/adminRoutes');

const app = express();

const allowedOrigins = [
  process.env.CLIENT_URL,
  'https://matchmakerv1-khkc.vercel.app',
  'http://localhost:5173',
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (
      !origin ||
      allowedOrigins.includes(origin) ||
      /^https:\/\/matchmakerv1-khkc.*\.vercel\.app$/.test(origin)
    ) {
      return callback(null, true);
    }
    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true,
}));

app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Test DB connection on startup
db.getConnection()
  .then(conn => {
    console.log('✅ Connected to MySQL database');
    conn.release();
  })
  .catch(err => console.error('❌ Database connection failed:', err.message));

app.use('/api/auth',          authRoutes);
app.use('/api/matches',       matchRoutes);
app.use('/api/users',         userRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/messages',      messageRoutes);
app.use('/api/photos',        require('./routes/photoRoutes'));
app.use('/api/rooms',         require('./routes/roomRoutes'));
app.use('/api/news',          require('./routes/newsRoutes'));
app.use('/api/admin',         adminRoutes);

// Debug route — verify admin DB row without logging in
// Visit: http://localhost:5000/debug/admin
app.get('/debug/admin', async (_req, res) => {
  try {
    const [rows] = await db.execute(
      "SELECT user_id, full_name, email, role, status, is_verified FROM users WHERE email = 'admin@unimatch.com'"
    );
    if (rows.length === 0) return res.json({ error: 'Admin not found in DB' });
    res.json(rows[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/', (_req, res) => res.send('UniMatch API running'));

if (require.main === module) {
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

module.exports = app;