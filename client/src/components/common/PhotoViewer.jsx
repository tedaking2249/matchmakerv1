import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import api from '../../api/axios';

const buttonStyle = {
  background: 'rgba(255, 255, 255, 0.16)',
  color: '#fff',
  border: '1px solid rgba(255, 255, 255, 0.18)',
  borderRadius: 20,
  padding: '10px 16px',
  fontWeight: 700,
  fontSize: '0.9rem',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
};

// Telegram-style swipeable photo gallery viewer; without userId it manages your own photos
const PhotoViewer = ({ userId, onClose, onChange }) => {
  const [photos, setPhotos] = useState([]);
  const [index, setIndex]   = useState(0);
  const [status, setStatus] = useState('Loading...');
  const touchRef = useRef({ x: 0, y: 0, swiped: false });

  const run = async (request, changed) => {
    try {
      const { data } = await request();
      setPhotos(data.photos || []);
      setIndex(0);
      setStatus(data.photos?.length ? '' : 'No photos yet');
      if (changed && onChange) onChange(data.main);
    } catch (err) {
      setStatus(err.response?.data?.error || 'Something went wrong. Please try again.');
    }
  };

  useEffect(() => {
    run(() => api.get(userId ? `/photos/${userId}` : '/photos'));
  }, [userId]);

  const add = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return setStatus('Photo must be under 4 MB.');
    const data = new FormData();
    data.append('photo', file);
    setStatus('Uploading...');
    run(() => api.post('/photos', data, { headers: { 'Content-Type': 'multipart/form-data' } }), true);
  };

  const remove = () => {
    if (!photos[index] || !window.confirm('Delete this photo?')) return;
    setStatus('Deleting...');
    run(() => api.delete(`/photos/${photos[index].photo_id}`), true);
  };

  const move = (step) => {
    if (photos.length <= 1) return;
    setIndex((prev) => (prev + step + photos.length) % photos.length);
  };

  const onTouchStart = (e) => {
    if (!e.touches[0]) return;
    touchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, swiped: false };
  };

  const onTouchEnd = (e) => {
    if (photos.length <= 1 || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - touchRef.current.x;
    const dy = e.changedTouches[0].clientY - touchRef.current.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      touchRef.current.swiped = true;
      move(dx < 0 ? 1 : -1);
      setTimeout(() => { touchRef.current.swiped = false; }, 250);
    }
  };

  return createPortal(
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 5000,
        background: 'rgba(10, 6, 16, 0.96)',
        color: '#fff',
        display: 'flex',
        flexDirection: 'column',
        padding: '14px 14px calc(16px + env(safe-area-inset-bottom))',
        gap: 10,
        touchAction: 'pan-y',
      }}
    >
      {/* Telegram-style top progress bars */}
      {photos.length > 1 && (
        <div style={{ display: 'flex', gap: 5 }}>
          {photos.map((p, idx) => (
            <button
              key={p.photo_id || idx}
              type="button"
              aria-label={`Photo ${idx + 1} of ${photos.length}`}
              onClick={() => setIndex(idx)}
              style={{
                flex: 1,
                height: 4,
                minHeight: 4,
                minWidth: 0,
                padding: 0,
                border: 'none',
                borderRadius: 4,
                cursor: 'pointer',
                background: idx === index ? '#ffffff' : 'rgba(255,255,255,0.32)',
              }}
            />
          ))}
        </div>
      )}

      {/* Top header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 700, fontSize: '0.95rem', opacity: 0.9 }}>
          {photos.length ? `${index + 1} of ${photos.length}` : 'Photos'}
        </span>
        <button type="button" style={buttonStyle} onClick={onClose}>✕ Close</button>
      </div>

      {/* Swipeable stage with tap zones */}
      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        style={{
          flex: 1,
          minHeight: 0,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          userSelect: 'none',
        }}
      >
        {photos[index] && (
          <img
            src={photos[index].url}
            alt={`Photo ${index + 1}`} className="pv-photo"
            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 16 }}
          />
        )}
        {photos.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => { if (!touchRef.current.swiped) move(-1); }}
              style={{
                position: 'absolute', left: 0, top: 0, bottom: 0, width: '35%',
                background: 'transparent', border: 'none', cursor: 'pointer',
              }}
            />
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => { if (!touchRef.current.swiped) move(1); }}
              style={{
                position: 'absolute', right: 0, top: 0, bottom: 0, width: '35%',
                background: 'transparent', border: 'none', cursor: 'pointer',
              }}
            />
          </>
        )}
      </div>

      {/* Thumbnail strip */}
      {photos.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, overflowX: 'auto', padding: '2px 4px' }}>
          {photos.map((p, idx) => (
            <button
              key={p.photo_id || idx}
              type="button"
              onClick={() => setIndex(idx)}
              style={{
                width: 48,
                height: 48,
                padding: 0,
                borderRadius: 10,
                overflow: 'hidden',
                flexShrink: 0,
                border: idx === index ? '2px solid #ff49db' : '2px solid transparent',
                opacity: idx === index ? 1 : 0.55,
                cursor: 'pointer',
                background: 'none',
              }}
            >
              <img src={p.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </button>
          ))}
        </div>
      )}

      {status && <div style={{ textAlign: 'center', fontSize: '0.9rem', minHeight: 20 }}>{status}</div>}

      {/* Bottom controls */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
        {photos.length > 1 && (
          <button type="button" style={buttonStyle} onClick={() => move(-1)}>‹ Previous</button>
        )}
        {photos.length > 1 && (
          <button type="button" style={buttonStyle} onClick={() => move(1)}>Next ›</button>
        )}
        {!userId && (
          <label style={{ ...buttonStyle, background: '#a349a4', borderColor: '#a349a4' }}>
            + Add photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={add}
              style={{ display: 'none' }}
            />
          </label>
        )}
        {!userId && photos[index] && (
          <button type="button" style={{ ...buttonStyle, background: '#d63b55', borderColor: '#d63b55' }} onClick={remove}>
            Delete
          </button>
        )}
      </div>
    </div>,
    document.body
  );
};

export default PhotoViewer;

