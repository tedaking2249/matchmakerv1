// End-to-end encryption for one-to-one chats (ECDH P-256 + HKDF + AES-GCM).
const subtle = globalThis.crypto.subtle;
const enc = new TextEncoder();
const dec = new TextDecoder();
const PREFIX = 'e1:';
const CURVE = { name: 'ECDH', namedCurve: 'P-256' };

const toB64 = (data) => btoa(String.fromCharCode(...new Uint8Array(data)));
const fromB64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const randomBytes = (n) => globalThis.crypto.getRandomValues(new Uint8Array(n));

async function passphraseKey(passphrase, salt) {
  const base = await subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

export async function createKeys(passphrase) {
  if (passphrase.length < 8) throw new Error('Passphrase must be at least 8 characters.');
  const pair = await subtle.generateKey(CURVE, true, ['deriveBits']);
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const privateJwk = await subtle.exportKey('jwk', pair.privateKey);
  const locked = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    await passphraseKey(passphrase, salt),
    enc.encode(JSON.stringify(privateJwk))
  );
  return {
    public_key: JSON.stringify(await subtle.exportKey('jwk', pair.publicKey)),
    encrypted_private_key: toB64(locked),
    salt: toB64(salt),
    iv: toB64(iv),
  };
}

export async function unlockPrivateKey(passphrase, record) {
  const plain = await subtle.decrypt(
    { name: 'AES-GCM', iv: fromB64(record.iv) },
    await passphraseKey(passphrase, fromB64(record.salt)),
    fromB64(record.encrypted_private_key)
  );
  return subtle.importKey('jwk', JSON.parse(dec.decode(plain)), CURVE, false, ['deriveBits']);
}

export async function chatKey(myPrivateKey, theirPublicKey, matchId) {
  const publicKey = await subtle.importKey('jwk', JSON.parse(theirPublicKey), CURVE, false, []);
  const bits = await subtle.deriveBits({ name: 'ECDH', public: publicKey }, myPrivateKey, 256);
  const base = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode(`match:${matchId}`) },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

export async function encryptMessage(key, text, senderId) {
  const iv = randomBytes(12);
  const data = await subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(String(senderId)) },
    key, enc.encode(text)
  );
  return `${PREFIX}${toB64(iv)}:${toB64(data)}`;
}

export async function decryptMessage(key, stored, senderId) {
  if (!stored.startsWith(PREFIX)) return { text: stored, encrypted: false };
  try {
    const [iv, data] = stored.slice(PREFIX.length).split(':');
    const plain = await subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(iv), additionalData: enc.encode(String(senderId)) },
      key, fromB64(data)
    );
    return { text: dec.decode(plain), encrypted: true };
  } catch {
    return { text: 'This message cannot be decrypted.', encrypted: true };
  }
}


// Encrypts / decrypts raw file bytes (photos, voice) with the same chat key
export async function encryptBytes(key, buffer, senderId) {
  const iv = randomBytes(12);
  const data = await subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: enc.encode(String(senderId)) },
    key, buffer
  );
  const out = new Uint8Array(12 + data.byteLength);
  out.set(iv, 0);
  out.set(new Uint8Array(data), 12);
  return out;
}

export async function decryptBytes(key, buffer, senderId) {
  const bytes = new Uint8Array(buffer);
  return subtle.decrypt(
    { name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: enc.encode(String(senderId)) },
    key, bytes.slice(12)
  );
}
