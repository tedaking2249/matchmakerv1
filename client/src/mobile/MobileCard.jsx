import React, { useState } from 'react';
import s from './mobile.module.css';

const list = (v) => String(v || '').split(',').map(i => i.trim()).filter(Boolean);

export default function MobileCard({ profile, swipeDirection, onSkip, onLike, onSuperLike, progressText }) {
  const [index, setIndex] = useState(0);
  const [info, setInfo] = useState(false);
  const [startX, setStartX] = useState(null);
  const name = profile.full_name || 'Student';
  const fallback = 'https://ui-avatars.com/api/?size=400&name=' + encodeURIComponent(name);
  const photos = [...new Set([profile.profile_picture, ...(profile.photos || [])].filter(p => typeof p === 'string' && p))];
  const move = (step) => photos.length && setIndex((index + step + photos.length) % photos.length);
  const bio = profile.bio === 'Tell us about yourself...' ? '' : profile.bio;

  return (
    <article className={`${s.card} ${swipeDirection === 'like' ? s.right : swipeDirection ? s.left : ''}`}>
      <div
        className={s.photo}
        onClick={() => move(1)}
        onTouchStart={(e) => setStartX(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - startX;
          if (Math.abs(dx) > 40) { e.preventDefault(); move(dx < 0 ? 1 : -1); }
        }}
      >
        <img src={photos[index] || fallback} alt={name} onError={(e) => { e.target.onerror = null; e.target.src = fallback; }} />
        {photos.length > 1 && <span className={s.count}>{index + 1}/{photos.length}</span>}
        <div className={s.name}>
          <h2>{name}{profile.age ? `, ${profile.age}` : ''}</h2>
          <p>{[profile.major, profile.university].filter(Boolean).join(' - ')}</p>
        </div>
      </div>
      <div className={`${s.info} ${info ? s.infoOpen : ''}`}>
        <p className={info ? '' : s.clamp}>{bio || 'No bio yet.'}</p>
        <div className={s.tags}>
          {list(profile.interests).map((t, i) => <span key={i}>{t}</span>)}
        </div>
      </div>
      <div className={s.actions}>
        <button type="button" onClick={onSkip}>{'\u2715'}<small>Pass</small></button>
        <button type="button" onClick={onSuperLike}>{'\u2B50'}<small>Spark</small></button>
        <button type="button" className={s.like} onClick={onLike}>{'\u{1F49C}'}<small>Like</small></button>
        <button type="button" onClick={() => setInfo(!info)}>{'\u2139\uFE0F'}<small>{info ? 'Less' : 'Info'}</small></button>
      </div>
      <p className={s.progress}>{progressText}</p>
    </article>
  );
}
