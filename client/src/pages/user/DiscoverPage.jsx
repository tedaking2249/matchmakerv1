import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Navbar from '../../components/common/Navbar';
import DiscoveryCard from '../../components/common/DiscoveryCard';
import styles from './DiscoverPage.module.css';

const avatarFallback = (name) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Student')}&background=a349a4&color=fff&size=200`;

const DiscoverPage = () => {
  const [profiles,       setProfiles]       = useState([]);
  const [currentIndex,   setCurrentIndex]   = useState(0);
  const [loading,        setLoading]        = useState(true);
  const [swipeDirection, setSwipeDirection] = useState('');
  const [matchedUser,    setMatchedUser]    = useState(null);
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

  // Start over once everyone has been seen
  useEffect(() => {
    if (loading || profiles.length === 0 || currentIndex < profiles.length) return;
    api.get('/matches/discovery')
      .then(res => { if (res.data.length) { setProfiles(res.data); setCurrentIndex(0); } })
      .catch(() => {});
  }, [currentIndex, profiles.length, loading]);

  const handleAction = async (type) => {
    const target = profiles[currentIndex];
    if (!target) return;

    setSwipeDirection(type === 'Like' ? 'like' : 'skip');

    try {
      const res = await api.post('/matches/interaction', {
        receiverId: target.user_id,
        type,
      });

      setTimeout(() => {
        setSwipeDirection('');
        if (type === 'Like' && res.data.isMutual) {
          setMatchedUser(target);
        } else {
          setCurrentIndex(prev => prev + 1);
        }
      }, 350);
    } catch (err) {
      console.error(err);
      setSwipeDirection('');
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

  const profile = profiles[currentIndex];

  return (
    <div className={styles.pageWrapper}>
      <Navbar />

      {/* ── Match overlay ── */}
      {matchedUser && (
        <div className={styles.matchOverlay}>
          <div className={styles.matchContent}>
            <div className={styles.matchAvatars}>
              <img
                src={user.profile_picture || avatarFallback(user.full_name || 'You')}
                alt="you"
                className={styles.matchAvatar}
                onError={(e) => { e.target.src = avatarFallback(user.full_name || 'You'); }}
              />
              <span>💜</span>
              <img
                src={matchedUser.profile_picture || avatarFallback(matchedUser.full_name)}
                alt="match"
                className={styles.matchAvatar}
                onError={(e) => { e.target.src = avatarFallback(matchedUser.full_name); }}
              />
            </div>
            <h1>It's a Match! 💜</h1>
            <p>You both liked each other.</p>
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
          <DiscoveryCard
            key={profile.user_id}
            profile={profile}
            myInterests={myInterests}
            swipeDirection={swipeDirection}
            onSkip={() => handleAction('Skip')}
            onLike={() => handleAction('Like')}
            onSuperLike={() => handleAction('Like')}
            progressText={`${currentIndex + 1} / ${profiles.length} students`}
          />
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
