import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Navbar from '../../components/common/Navbar';

const avatar = (name) =>
  'https://ui-avatars.com/api/?name=' + encodeURIComponent(name || 'Student') + '&background=a349a4&color=fff&size=200';

export default function LikesPage() {
  const navigate = useNavigate();
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [matched, setMatched] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/matches/likes')
      .then(res => setPeople(res.data))
      .catch(() => setError('Could not load likes. Please try again.'))
      .finally(() => setLoading(false));
  }, []);

  const likeBack = async (p) => {
    setBusy(p.user_id);
    setError('');
    try {
      const res = await api.post('/matches/interaction', { receiverId: p.user_id, type: 'Like' });
      setPeople(prev => prev.filter(x => x.user_id !== p.user_id));
      if (res.data.isMutual) setMatched(p);
    } catch {
      setError('Could not like back. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const pass = (p) => setPeople(prev => prev.filter(x => x.user_id !== p.user_id));

  const btn = { border: 'none', borderRadius: 20, padding: '8px 16px', cursor: 'pointer', fontWeight: 600 };

  return (
    <div style={{ minHeight: '100vh', background: '#faf7fc' }}>
      <Navbar />
      <main style={{ maxWidth: 720, margin: '0 auto', padding: '90px 16px 110px' }}>
        <h1 style={{ margin: '0 0 4px' }}>Who liked you</h1>
        <p style={{ color: '#777', margin: '0 0 20px' }}>Like them back to start a match and chat.</p>
        {error && <p style={{ color: '#c0392b' }}>{error}</p>}
        {loading && <p>Loading...</p>}
        {!loading && people.length === 0 && <p>No new likes right now. Check back soon!</p>}
        {people.map(p => (
          <div key={p.user_id} style={{ display: 'flex', gap: 14, alignItems: 'center', background: '#fff', borderRadius: 16, padding: 14, marginBottom: 12, boxShadow: '0 2px 10px rgba(0,0,0,0.06)', color: '#222' }}>
            <img
              src={p.profile_picture || avatar(p.full_name)}
              alt={p.full_name}
              onError={(e) => { e.target.src = avatar(p.full_name); }}
              style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover' }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <strong>{p.full_name}{p.age ? ', ' + p.age : ''}</strong>
              <div style={{ color: '#777', fontSize: '0.85rem' }}>{[p.major, p.university].filter(Boolean).join(' - ')}</div>
              {p.bio && <div style={{ fontSize: '0.85rem', marginTop: 4, color: '#444' }}>{p.bio.length > 100 ? p.bio.slice(0, 100) + '...' : p.bio}</div>}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button type="button" disabled={busy === p.user_id} onClick={() => likeBack(p)} style={{ ...btn, background: 'linear-gradient(135deg,#ff6ec4,#7873f5)', color: '#fff' }}>
                {busy === p.user_id ? '...' : 'Like back'}
              </button>
              <button type="button" onClick={() => pass(p)} style={{ ...btn, background: '#eee', color: '#555' }}>Pass</button>
            </div>
          </div>
        ))}
      </main>

      {matched && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div style={{ background: '#fff', color: '#222', borderRadius: 20, padding: 28, textAlign: 'center', maxWidth: 320 }}>
            <h2 style={{ marginTop: 0 }}>It is a match!</h2>
            <p>You and {matched.full_name} liked each other.</p>
            <button type="button" onClick={() => navigate('/chat/' + matched.user_id)} style={{ ...btn, background: 'linear-gradient(135deg,#ff6ec4,#7873f5)', color: '#fff', display: 'block', width: '100%', marginBottom: 8 }}>Start conversation</button>
            <button type="button" onClick={() => setMatched(null)} style={{ ...btn, background: '#eee', color: '#555', width: '100%' }}>Keep browsing</button>
          </div>
        </div>
      )}
    </div>
  );
}
