const nodeCrypto = require('crypto');

const PREFIX = 'enc1:';

// MESSAGE_ENCRYPTION_KEY: 64 hex characters (32 bytes). Keep a backup: without it old messages cannot be read.
function getKey() {
  const raw = (process.env.MESSAGE_ENCRYPTION_KEY || '').trim();
  if (!raw) return null;
  const buf = /^[0-9a-fA-F]{64}$/.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
  return buf.length === 32 ? buf : null;
}

const enabled = () => getKey() !== null;

// Encrypts a message before it is stored. If the key is missing the site keeps working but logs a warning.
function seal(text) {
  const key = getKey();
  if (!key) {
    console.warn('MESSAGE_ENCRYPTION_KEY is missing or invalid: storing message WITHOUT encryption');
    return text;
  }
  const iv = nodeCrypto.randomBytes(12);
  const cipher = nodeCrypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(String(text), 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}

// Decrypts a stored message. Older plain messages are returned unchanged.
function open(value) {
  if (typeof value !== 'string' || !value.startsWith(PREFIX)) return value;
  const key = getKey();
  if (!key) return '[encrypted message]';
  try {
    const buf = Buffer.from(value.slice(PREFIX.length), 'base64');
    const decipher = nodeCrypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
    decipher.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
  } catch (error) {
    return '[could not decrypt]';
  }
}

module.exports = { seal, open, enabled };
