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

// Extra origins can be added without code changes via CLIENT_URL
// (comma-separated, e.g. "https://a.vercel.app,https://b.com").
const envOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map(o => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const allowedOrigins = [
  ...envOrigins,
  'https://matchmakerv1.vercel.app',        // main production domain
  'https://matchmakerv1-khkc.vercel.app',   // previous deployment URL
  'http://localhost:5173',                  // local Vite dev server
];

// Vercel preview deployments, e.g. matchmakerv1-git-main-xyz.vercel.app
const previewOriginPattern = /^https:\/\/matchmakerv1(-[a-z0-9-]+)?\.vercel\.app$/;

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || previewOriginPattern.test(origin)) {
      return callback(null, true);
    }
    console.warn(`CORS blocked for origin: ${origin}`);
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions)); // answer preflight requests for every route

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