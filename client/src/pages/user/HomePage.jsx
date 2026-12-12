import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Navbar from '../../components/common/Navbar';
import DiscoveryCard from '../../components/common/DiscoveryCard';
import styles from './HomePage.module.css';

const avatarFallback = (name) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'Student')}&background=a349a4&color=fff&size=200`;

const HomePage = () => {
  const [profiles,         setProfiles]         = useState([]);
  const [currentIndex,     setCurrentIndex]     = useState(0);
  const [showMatchOverlay, setShowMatchOverlay] = useState(false);
  const [matchedUser,      setMatchedUser]      = useState(null);
  const [loading,          setLoading]          = useState(true);
  const [swipeDirection,   setSwipeDirection]   = useState('');
  const navigate = useNavigate();

  const user        = JSON.parse(localStorage.getItem('user') || '{}');
  const myInterests = (user?.interests || '').split(',').map(i => i.trim()).filter(Boolean);

  const [filters, setFilters] = useState({ minAge: '', maxAge: '', university: '', year: '' });
  const setFilter = (key) => (e) => setFilters(prev => ({ ...prev, [key]: e.target.value }));

  const [applied, setApplied] = useState({});
  const fetchProfiles = async (params) => {
    try {
      const res = await api.get('/matches/discovery', { params });
      setProfiles(res.data);
      setApplied(params || {});
      setShowFilters(false);
      setCurrentIndex(0);
    } catch (err) {
      console.error('Discovery fetch failed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProfiles(); }, []);

  const [showFilters, setShowFilters] = useState(false);
  const filtersActive = Object.values(applied).some(Boolean);
  const emptyFilters = { minAge: '', maxAge: '', university: '', year: '' };
  const resetFilters = () => { setFilters(emptyFilters); fetchProfiles(emptyFilters); };

  const filterBar = (
    <form className={styles.filterCard} onSubmit={(e) => { e.preventDefault(); fetchProfiles(filters); }}>
      <label className={styles.filterField}>
        <span>Age</span>
        <div className={styles.ageRange}>
          <input type="number" min="18" max="99" placeholder="Min" aria-label="Minimum age" value={filters.minAge} onChange={setFilter('minAge')} />
          <input type="number" min="18" max="99" placeholder="Max" aria-label="Maximum age" value={filters.maxAge} onChange={setFilter('maxAge')} />
        </div>
      </label>
      <label className={styles.filterField}>
        <span>University</span>
        <select value={filters.university} onChange={setFilter('university')}>
          <option value="">Any university</option>
          {['Addis Ababa University', 'Jimma University', 'Hawassa University', 'Bahir Dar University', 'Mekelle University',
            'Gondar University', 'Adama Science and Technology University', 'Black Lion Hospital University',
            'Dire Dawa University', 'Other'].map(u => <option key={u}>{u}</option>)}
        </select>
      </label>
      <label className={styles.filterField}>
        <span>Year</span>
        <select value={filters.year} onChange={setFilter('year')}>
          <option value="">Any year</option>
          {['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduate'].map(y => <option key={y}>{y}</option>)}
        </select>
      </label>
      <div className={styles.filterActions}>
        <button type="submit" className={styles.applyBtn}>Apply</button>
        {filtersActive && <button type="button" className={styles.resetBtn} onClick={resetFilters}>Reset</button>}
      </div>
    </form>
  );

  const handleInteraction = async (type) => {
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
          setShowMatchOverlay(true);
        } else {
          setCurrentIndex(prev => prev + 1);
        }
      }, 350);
    } catch (err) {
      console.error(err);
      setSwipeDirection('');
    }
  };

  // Start over once everyone has been seen, keeping the current filters
  useEffect(() => {
    if (loading || profiles.length === 0 || currentIndex < profiles.length) return;
    fetchProfiles(applied);
  }, [currentIndex, profiles.length, loading]);

  const handleCloseMatch = () => {
    setShowMatchOverlay(false);
    setMatchedUser(null);
    setCurrentIndex(prev => prev + 1);
  };

  if (loading) {
    return (
      <div className={styles.pageWrapper}>
        <Navbar />
        <div className={styles.loader}>Finding mystery students... 💜</div>
      </div>
    );
  }

  const currentProfile = profiles[currentIndex];
  const isFirst = currentIndex === 0;

  return (
    <div className={styles.pageWrapper}>
      <Navbar />

      {/* ── Match Overlay ── */}
      {showMatchOverlay && matchedUser && (
        <div className={styles.matchOverlay}>
          <div className={styles.matchContent}>
            <div className={styles.matchAvatars}>
              <img
                src={user.profile_picture || avatarFallback(user.full_name || 'You')}
                alt="you"
                className={styles.matchAvatar}
                onError={(e) => { e.target.src = avatarFallback(user.full_name || 'You'); }}
              />
              <span className={styles.matchHeart}>💜</span>
              <img
                src={matchedUser.profile_picture || avatarFallback(matchedUser.full_name)}
                alt="match"
                className={styles.matchAvatar}
                onError={(e) => { e.target.src = avatarFallback(matchedUser.full_name); }}
              />
            </div>
            <h1>It's a Match!</h1>
            <p>You and {matchedUser.full_name || 'a mystery student'} liked each other.</p>
            <button
              className={styles.matchBtn}
              onClick={() => navigate(`/chat/${matchedUser.user_id}`)}
            >
              Start Conversation 💬
            </button>
            <button className={styles.matchSkipBtn} onClick={handleCloseMatch}>
              Keep Swiping
            </button>
          </div>
        </div>
      )}

      <main className={styles.mainContent}>
        <div className={styles.heroText}>
          <h1>Daily Spark ✨</h1>
          <p>Discover your mystery match for today</p>
        </div>

        <button type="button" className={styles.filterToggle} onClick={() => setShowFilters(!showFilters)}>
          {showFilters ? 'Hide filters' : 'Filters'}
        </button>
        <div className={showFilters ? styles.filterPanelOpen : styles.filterPanel}>{filterBar}</div>

        {currentProfile ? (
          <DiscoveryCard
            key={currentProfile.user_id}
            profile={currentProfile}
            myInterests={myInterests}
            isDailySpark={isFirst}
            swipeDirection={swipeDirection}
            onSkip={() => handleInteraction('Skip')}
            onLike={() => handleInteraction('Like')}
            onSuperLike={() => handleInteraction('Like')}
            progressText={`${currentIndex + 1} of ${profiles.length} students`}
          />
        ) : (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>✨</div>
            <h2>{filtersActive ? 'No one matches these filters' : 'You have seen everyone!'}</h2>
            <p>{filtersActive ? 'Try a wider age range or reset the filters.' : 'Check back later or update your profile to find more matches.'}</p>
            <button onClick={() => navigate('/profile/edit')} className={styles.emptyBtn}>
              Update My Profile
            </button>
          </div>
        )}
      </main>
    </div>
  );
};

export default HomePage;
