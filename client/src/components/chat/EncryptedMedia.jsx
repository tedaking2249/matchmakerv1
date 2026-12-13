import React, { useEffect, useState } from 'react';
import { decryptBytes } from '../../utils/e2ee';

const CLOUD = 'https://res.cloudinary.com/';
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// A media message is the text "[media]" followed by {"k":"img"|"audio","u":url,"t":mime}
export function parseMedia(text) {
  if (typeof text !== 'string' || !text.startsWith('[media]')) return null;
  try {
    const meta = JSON.parse(text.slice(7));
    const kindOk = meta.k === 'img' || meta.k === 'audio';
    if (kindOk && typeof meta.u === 'string' && meta.u.startsWith(CLOUD)) return meta;
  } catch (e) { /* plain text message */ }
  return null;
}

export default function EncryptedMedia({ meta, secret, senderId }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setSrc('');
    setFailed(false);
    (async () => {
      try {
        const res = await fetch(meta.u);
        if (!res.ok) throw new Error('download failed');
        const plain = await decryptBytes(secret, await res.arrayBuffer(), senderId);
        const base = String(meta.t || '').split(';')[0];
        const type = meta.k === 'img'
          ? (IMAGE_TYPES.includes(base) ? base : 'image/jpeg')
          : (base.startsWith('audio/') ? base : 'audio/webm');
        objectUrl = URL.createObjectURL(new Blob([plain], { type }));
        if (active) setSrc(objectUrl); else URL.revokeObjectURL(objectUrl);
      } catch (e) {
        if (active) setFailed(true);
      }
    })();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [meta.u, meta.k, meta.t, secret, senderId]);

  if (failed) return <em style={{ opacity: 0.7 }}>This attachment could not be opened.</em>;
  if (!src) return <em style={{ opacity: 0.7 }}>Loading...</em>;

  if (meta.k === 'img') {
    return (
      <a href={src} target="_blank" rel="noreferrer">
        <img
          src={src}
          alt="Photo"
          style={{ display: 'block', width: 240, maxWidth: '100%', maxHeight: 320, objectFit: 'cover', borderRadius: 12 }}
        />
      </a>
    );
  }
  return <audio controls src={src} style={{ display: 'block', width: 230, maxWidth: '100%' }} />;
}
