const express = require('express');
const multer = require('multer');
const os = require('os');
const path = require('path');
const fs = require('fs');
const cloudinary = require('cloudinary').v2;
const db = require('../config/db');
const uploadImage = require('../config/cloudinary');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
const MAX_PHOTOS = 10;

const upload = multer({
  storage: multer.diskStorage({
    destination: os.tmpdir(),
    filename: (req, file, cb) => cb(null, `photo_${req.user.id}_${Date.now()}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)),
}).single('photo');

// Create the table the first time it is needed
let ready;
const ensureTable = () => (ready ||= db.execute(`CREATE TABLE IF NOT EXISTS photos (
  photo_id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  url TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, url)
)`).catch(err => { ready = null; throw err; }));

// Current profile picture; also keeps it in the gallery
async function currentPhoto(userId) {
  await ensureTable();
  const [rows] = await db.execute('SELECT profile_picture FROM profiles WHERE user_id = ?', [userId]);
  const url = rows[0]?.profile_picture || '';
  if (url.startsWith('http') && !url.includes('ui-avatars.com')) {
    await db.execute('INSERT INTO photos (user_id, url) VALUES (?, ?) ON CONFLICT (user_id, url) DO NOTHING', [userId, url]);
  }
  return url;
}

async function gallery(userId) {
  const main = await currentPhoto(userId);
  const [photos] = await db.execute('SELECT photo_id, url FROM photos WHERE user_id = ? ORDER BY photo_id DESC', [userId]);
  photos.sort((a, b) => (b.url === main) - (a.url === main));
  return { photos, main };
}

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error('Photo error:', error.message);
    res.status(500).json({ error: 'Something went wrong with your photo.' });
  }
};

router.get('/', protect, handle(async (req, res) => res.json(await gallery(req.user.id))));

// Another person's photos: only after you have matched
router.get('/:userId', protect, handle(async (req, res) => {
  const me = req.user.id;
  const other = parseInt(req.params.userId, 10);
  if (!other) return res.status(400).json({ error: 'Invalid user' });
  if (other !== me) {
    const [match] = await db.execute(
      'SELECT match_id FROM matches WHERE (user_one_id = ? AND user_two_id = ?) OR (user_one_id = ? AND user_two_id = ?)',
      [me, other, other, me]
    );
    if (!match.length) return res.status(403).json({ error: 'You can only see photos of your matches.' });
  }
  res.json(await gallery(other));
}));

router.post('/', protect, (req, res) => upload(req, res, handle(async () => {
  if (!req.file) return res.status(400).json({ error: 'Choose a JPG, PNG, WebP or GIF image.' });
  const { photos } = await gallery(req.user.id);
  if (photos.length >= MAX_PHOTOS) {
    fs.unlink(req.file.path, () => {});
    return res.status(400).json({ error: `You can have up to ${MAX_PHOTOS} photos. Delete one first.` });
  }
  const url = await uploadImage(req.file.path);
  await db.execute('INSERT INTO photos (user_id, url) VALUES (?, ?)', [req.user.id, url]);
  await db.execute('UPDATE profiles SET profile_picture = ? WHERE user_id = ?', [url, req.user.id]);
  res.status(201).json(await gallery(req.user.id));
})));

router.delete('/:photoId', protect, handle(async (req, res) => {
  const me = req.user.id;
  const main = await currentPhoto(me);
  const [rows] = await db.execute('SELECT url FROM photos WHERE photo_id = ? AND user_id = ?', [parseInt(req.params.photoId, 10) || 0, me]);
  if (!rows.length) return res.status(404).json({ error: 'Photo not found' });
  const { url } = rows[0];
  await db.execute('DELETE FROM photos WHERE user_id = ? AND url = ?', [me, url]);

  if (url === main) {
    const [next] = await db.execute('SELECT url FROM photos WHERE user_id = ? ORDER BY photo_id DESC LIMIT 1', [me]);
    const [users] = await db.execute('SELECT full_name FROM users WHERE user_id = ?', [me]);
    const fallback = `https://ui-avatars.com/api/?name=${encodeURIComponent(users[0].full_name)}&background=b44fdf&color=fff&size=150`;
    await db.execute('UPDATE profiles SET profile_picture = ? WHERE user_id = ?', [next[0]?.url || fallback, me]);
  }

  // Remove the file from Cloudinary too
  const publicId = url.match(/\/(unimatch\/profiles\/[^/.]+)\.\w+$/)?.[1];
  if (publicId) await cloudinary.uploader.destroy(publicId, { invalidate: true }).catch(e => console.error(e.message));

  res.json(await gallery(me));
}));

module.exports = router;
