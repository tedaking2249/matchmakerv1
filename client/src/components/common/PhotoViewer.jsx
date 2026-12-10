import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../../api/axios';

const button = { background: 'rgba(255,255,255,0.15)', color: '#fff', border: 'none', borderRadius: 20, padding: '10px 18px', fontWeight: 700, cursor: 'pointer' };

// Without userId it shows your own photos, with add and delete
const PhotoViewer = ({ userId, onClose, onChange }) => {
  const [photos, setPhotos] = useState([]);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState('Loading...');

  const run = async (request, changed) => {
    try {
      const { data } = await request();
      setPhotos(data.photos);
      setIndex(0);
      setStatus(data.photos.length ? '' : 'No photos yet');
      if (changed && onChange) onChange(data.main);
    } catch (err) {
      setStatus(err.response?.data?.error || 'Something went wrong. Please try again.');
    }
  };

  useEffect(() => { run(() => api.get(userId ? '/photos/' + userId : '/photos')); }, [userId]);

  const add = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return setStatus('Photo must be under 4 MB.');
    const data = new FormData();
    data.append('photo', file);
    setStatus('Uploading...');
    run(() => api.post('/photos', data, { headers: { 'Content-Type': 'multipart/form-data' } }), true);
  };

  const remove = () => {
    if (!window.confirm('Delete this photo?')) return;
    setStatus('Deleting...');
    run(() => api.delete('/photos/' + photos[index].photo_id), true);
  };

  const move = (step) => setIndex((index + step + photos.length) % photos.length);

  return createPortal(
    <div
      onClick={(e) => e.stopPropagation()}
      style={{ position: 'fixed', inset: 0, zIndex: 5000, background: 'rgba(10,5,15,0.95)', color: '#fff', display: 'flex', flexDirection: 'column', padding: 16, gap: 12 }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span>{photos.length ? `${index + 1} of ${photos.length}` : ''}</span>
        <button type="button" style={button} onClick={onClose}>Close</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {photos[index] && <img src={photos[index].url} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 16 }} />}
      </div>
      <div style={{ textAlign: 'center', minHeight: 20 }}>{status}</div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
        {photos.length > 1 && <button type="button" style={button} onClick={() => move(-1)}>Previous</button>}
        {photos.length > 1 && <button type="button" style={button} onClick={() => move(1)}>Next</button>}
        {!userId && (
          <label style={{ ...button, background: '#a349a4' }}>
            Add photo
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={add} style={{ display: 'none' }} />
          </label>
        )}
        {!userId && photos[index] && <button type="button" style={{ ...button, background: '#d63b55' }} onClick={remove}>Delete</button>}
      </div>
    </div>,
    document.body
  );
};

export default PhotoViewer;
