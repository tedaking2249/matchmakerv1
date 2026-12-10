import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Navbar from '../../components/common/Navbar';
import styles from './DiscoverPage.module.css';

const DiscoverPage = () => {
  const [profiles,     setProfiles]     = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading,      setLoading]      = useState(true);
  const [actionClass,  setActionClass]  = useState('');
  const [matchedUser,  setMatchedUser]  = useState(null);
  const navigate = useNavigate();

  const user        = JSON.parse(localStorage.getItem('user') || '{}');
  const myInterests = (user?.interests || '').split(',').map(i => i.trim()).filter(Boolean);

  useEffect(() => {
    const fetchProfiles = async () => {
      try {
        const res = await api.get('/matches/discovery');
        setProfiles(res.data);
      } catch (err) {
        console.error('Fetch failed:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfiles();
  }, []);

  const handleAction = async (type) => {
    const target = profiles[currentIndex];
    if (!target) return;

    setActionClass(type === 'Like' ? styles.swipeRight : styles.swipeLeft);

    try {
      const res = await api.post('/matches/interaction', {
        receiverId: target.user_id,
        type,
      });

      setTimeout(() => {
        setActionClass('');
        if (type === 'Like' && res.data.isMutual) {
          setMatchedUser(target);
        } else {
          setCurrentIndex(prev => prev + 1);
        }
      }, 350);
    } catch (err) {
      console.error(err);
      setActionClass('');
    }
  };

  if (loading) {
    return (
      <div className={styles.pageWrapper}>
        <Navbar />
        <div className={styles.loader}>Loading students... 💜</div>
      </div>
    );
  }

  const profile         = profiles[currentIndex];
  const theirInterests  = profile?.interests
    ? profile.interests.split(',').map(i => i.trim()).filter(Boolean)
    : [];
  const mutualInterests = theirInterests.filter(i => myInterests.includes(i));
  const matchPct        = theirInterests.length > 0
    ? Math.round((mutualInterests.length / theirInterests.length) * 100)
    : 0;

  return (
    <div className={styles.pageWrapper}>
      <Navbar />

      {/* ── Match overlay ── */}
      {matchedUser && (
        <div className={styles.matchOverlay}>
          <div className={styles.matchContent}>
            <div className={styles.matchAvatars}>
              <img
                src={user.profile_picture || 'https://via.placeholder.com/100'}
                alt="you"
                className={styles.matchAvatar}
              />
              <span>💜</span>
              <img
                src={matchedUser.profile_picture || 'https://via.placeholder.com/100'}
                alt="match"
                className={styles.matchAvatar}
              />
            </div>
            <h1>It's a Match! 💜</h1>
            <p>You both liked each other.</p>
            {/* Goes directly to chat with this user */}
            <button
              className={styles.matchBtn}
              onClick={() => navigate(`/chat/${matchedUser.user_id}`)}
            >
              Start Conversation 💬
            </button>
            <button
              className={styles.skipMatchBtn}
              onClick={() => { setMatchedUser(null); setCurrentIndex(prev => prev + 1); }}
            >
              Keep Swiping
            </button>
          </div>
        </div>
      )}

      <main className={styles.mainContainer}>
        <div className={styles.heroText}>
          <h1>Discover 💜</h1>
          <p>Find your university match</p>
        </div>

        {profile ? (
          <div key={profile.user_id} className={`${styles.discoveryCard} ${actionClass}`}>

            <div className={styles.imageSection}>
              <img
                src={profile.profile_picture || 'https://via.placeholder.com/650x400'}
                alt="profile"
              />
              {profile.is_online && (
                <div className={styles.statusBadge}>
                  <span className={styles.dot} /> Online
                </div>
              )}
              {matchPct > 0 && (
                <div className={styles.matchBadge}>{matchPct}% Match</div>
              )}
              <div className={styles.imageOverlay}>
                <h2>
                  {profile.full_name || `Student #${String(profile.user_id).slice(-4)}`}
                  {profile.age ? `, ${profile.age}` : ''}
                </h2>
                <p>
                  {profile.batch_year && `${profile.batch_year} · `}
                  {profile.major && `${profile.major} · `}
                  📍 {profile.university || 'University'}
                </p>
              </div>
            </div>

            <div className={styles.infoSection}>
              <div className={styles.about}>
                <h3>About</h3>
                <p>{profile.bio && profile.bio !== 'Tell us about yourself...' ? profile.bio : 'No bio yet.'}</p>
              </div>

              {theirInterests.length === 0 && (
                <div className={styles.about}>
                  <h3>Interests</h3>
                  <p>No interests added yet.</p>
                </div>
              )}

              {theirInterests.length > 0 && (
                <>
                  <h3>Interests</h3>
                  <div className={styles.tagGrid}>
                    {theirInterests.map(interest => (
                      <span
                        key={interest}
                        className={myInterests.includes(interest) ? styles.mutualTag : styles.tag}
                      >
                        {interest}{myInterests.includes(interest) && ' 🔥'}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {mutualInterests.length > 0 && (
                <p className={styles.mutualNote}>
                  💜 {mutualInterests.length} shared interest{mutualInterests.length > 1 ? 's' : ''}
                </p>
              )}

              <div className={styles.actionRow}>
                <button className={styles.skipBtn} onClick={() => handleAction('Skip')} title="Skip">✕</button>
                <button className={styles.likeBtn} onClick={() => handleAction('Like')} title="Like">💜</button>
                <button className={styles.superLikeBtn} onClick={() => handleAction('Like')} title="Super Like">⭐</button>
              </div>
              <p className={styles.footerText}>{currentIndex + 1} / {profiles.length} students</p>
            </div>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <div style={{ fontSize: '3.5rem', marginBottom: 16 }}>🎉</div>
            <h2>No more profiles!</h2>
            <p>You have seen everyone. Check back later!</p>
            <button onClick={() => navigate('/home')} className={styles.emptyBtn}>
              Back to Home
            </button>
          </div>
        )}
      </main>
    </div>
  );
};

export default DiscoverPage;
