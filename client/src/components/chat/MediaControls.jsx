import React, { useEffect, useRef, useState } from 'react';
import api from '../../api/axios';
import { encryptBytes } from '../../utils/e2ee';

// Shrink photos before encrypting so they are fast and stay under the 4 MB limit
async function compressImage(file) {
  if (file.type === 'image/gif') return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  if (!blob) throw new Error('compress failed');
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}

export default function MediaControls({ secret, senderId, matchId, disabled, onSend, onError }) {
  const fileRef = useRef(null);
  const rec = useRef({ recorder: null, chunks: [], timer: null, limit: null, cancelled: false });
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => () => {
    const r = rec.current;
    r.cancelled = true;
    clearInterval(r.timer);
    clearTimeout(r.limit);
    try { if (r.recorder && r.recorder.state !== 'inactive') r.recorder.stop(); } catch (e) { /* ignore */ }
  }, []);

  // Encrypt in the browser, upload the unreadable bytes, then send the (also encrypted) link
  const sendFile = async (file, kind) => {
    setBusy(true);
    try {
      const sealed = await encryptBytes(secret, await file.arrayBuffer(), senderId);
      const form = new FormData();
      form.append('matchId', matchId);
      form.append('file', new Blob([sealed], { type: 'application/octet-stream' }), 'media.bin');
      const res = await api.post('/media/upload', form);
      await onSend('[media]' + JSON.stringify({ k: kind, u: res.data.url, t: file.type }));
    } catch (err) {
      onError(err.response?.data?.error || 'Could not send. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const pickImage = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let ready;
    try { ready = await compressImage(file); } catch (err) {
      onError('That photo could not be read. Try a JPG or PNG.');
      return;
    }
    await sendFile(ready, 'img');
  };

  const finishRecording = (cancel) => {
    const r = rec.current;
    r.cancelled = cancel;
    if (r.recorder && r.recorder.state !== 'inactive') r.recorder.stop();
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError('Voice recording is not supported on this browser.');
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      onError('Microphone access was blocked. Allow it in your browser settings.');
      return;
    }
    const r = rec.current;
    const recorder = new MediaRecorder(stream);
    r.recorder = recorder;
    r.chunks = [];
    r.cancelled = false;
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) r.chunks.push(e.data); };
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      clearInterval(r.timer);
      clearTimeout(r.limit);
      setRecording(false);
      if (r.cancelled || !r.chunks.length) return;
      const type = recorder.mimeType || r.chunks[0].type || 'audio/webm';
      await sendFile(new File([new Blob(r.chunks, { type })], 'voice', { type }), 'audio');
    };
    recorder.start();
    setSeconds(0);
    setRecording(true);
    r.timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    r.limit = setTimeout(() => finishRecording(false), 120000);
  };

  const off = disabled || busy;
  const base = {
    background: 'transparent', border: 'none', boxShadow: 'none', width: 'auto', height: 'auto',
    minWidth: 0, color: 'inherit', cursor: 'pointer', padding: '4px 6px', fontSize: '1.3rem', lineHeight: 1,
  };
  const pill = { ...base, fontSize: '0.85rem', fontWeight: 700, border: '1px solid #ddd', borderRadius: 14, padding: '6px 12px' };

  if (recording) {
    const mm = Math.floor(seconds / 60);
    const ss = String(seconds % 60).padStart(2, '0');
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
        <span style={{ color: '#d63b55', fontWeight: 700 }}>{'\u25CF'} Recording {mm}:{ss}</span>
        <button type="button" style={pill} onClick={() => finishRecording(true)}>Cancel</button>
        <button type="button" style={{ ...pill, background: '#a349a4', color: '#fff', border: 'none' }} onClick={() => finishRecording(false)}>Send</button>
      </div>
    );
  }

  return (
    <>
      <input ref={fileRef} type="file" accept="image/*" onChange={pickImage} style={{ display: 'none' }} />
      <button
        type="button" title="Send a photo" aria-label="Send a photo" disabled={off}
        onClick={() => fileRef.current && fileRef.current.click()}
        style={{ ...base, opacity: off ? 0.4 : 1 }}
      >{'\u{1F4F7}'}</button>
      <button
        type="button" title="Record a voice message" aria-label="Record a voice message" disabled={off}
        onClick={startRecording}
        style={{ ...base, opacity: off ? 0.4 : 1 }}
      >{'\u{1F3A4}'}</button>
      {busy && <span style={{ fontSize: '0.75rem', opacity: 0.7 }}>Sending...</span>}
    </>
  );
}
