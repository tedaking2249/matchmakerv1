// Only links to our own Cloudinary account may be sent as photo / voice messages
const mediaProblem = (text) => {
  const t = String(text || '').trim();
  const kind = t.startsWith('[img]') ? '[img]' : t.startsWith('[audio]') ? '[audio]' : null;
  if (!kind) return null;
  const url = t.slice(kind.length).trim();
  const base = 'https://res.cloudinary.com/' + (process.env.CLOUDINARY_CLOUD_NAME || '') + '/';
  return url.startsWith(base) && !/\s/.test(url) ? null : 'Invalid media link';
};

module.exports = { mediaProblem };
