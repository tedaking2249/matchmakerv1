import React from 'react';

const CLOUD = 'https://res.cloudinary.com/';

export const isMediaText = (text) => /^\[(img|audio)\]https:\/\//.test(String(text || ''));

// Cloudinary can convert audio on the fly, so Safari and iPhones can play it too
const asMp3 = (url) => url.replace(/\.[a-z0-9]+$/i, '.mp3');

export default function MessageBody({ text, edited }) {
  const value = String(text || '');

  if (value.startsWith('[img]' + CLOUD)) {
    const url = value.slice(5).trim();
    return (
      <a href={url} target="_blank" rel="noreferrer">
        <img
          src={url}
          alt="Photo"
          loading="lazy"
          style={{ display: 'block', width: 240, maxWidth: '100%', maxHeight: 320, objectFit: 'cover', borderRadius: 12 }}
        />
      </a>
    );
  }

  if (value.startsWith('[audio]' + CLOUD)) {
    const url = value.slice(7).trim();
    return (
      <audio controls preload="none" style={{ display: 'block', width: 230, maxWidth: '100%' }}>
        <source src={asMp3(url)} type="audio/mpeg" />
        <source src={url} />
      </audio>
    );
  }

  return (
    <>
      {value}
      {edited && <em style={{ opacity: 0.7, fontSize: '0.75em' }}> (edited)</em>}
    </>
  );
}
