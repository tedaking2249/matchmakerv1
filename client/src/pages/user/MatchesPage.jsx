import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Navbar from '../../components/common/Navbar';
import styles from './MatchesPage.module.css';
import PhotoViewer from '../../components/common/PhotoViewer';

// FIX: component was named "HomePage" — renamed to "MatchesPage"
const MatchesPage = () => {
  const [matches, setMatches]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const navigate = useNavigate();
  const [viewId, setViewId] = useState(null);

  useEffect(() => {
    const fetchMatches = async () => {
      try {
        // Uses the new /api/matches/all endpoint
        const res = await api.get('/matches/all');
        setMatches(res.data);
      } catch (err) {
        console.error('Failed to fetch matches:', err);
        setError('Could not load matches. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    fetchMatches();
  }, []);

  const handleUnmatch = async (matchId) => {
    if (!window.confirm('Are you sure you want to unmatch?')) return;
    try {
      await api.delete(`/matches/${matchId}`);
      setMatches(prev => prev.filter(m => m.match_id !== matchId));
    } catch {
      alert('Could not unmatch. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className={styles.pageWrapper}>
        <Navbar />
        <div className={styles.loader}>Loading your matches... 💜</div>
      </div>
    );
  }

  return (
    <div className={styles.pageWrapper}>
      <Navbar />
      {viewId && <PhotoViewer userId={viewId} onClose={() => setViewId(null)} />}
      <div className={styles.matchesContent}>
        <div className={styles.header}>
          <h1>Your Matches ❤️</h1>
          <p>{matches.length > 0 ? `${matches.length} mutual match${matches.length !== 1 ? 'es' : ''}` : 'No matches yet'}</p>
        </div>

        {error && <p style={{ color: 'red', textAlign: 'center' }}>{error}</p>}

        <div className={styles.matchesGrid}>
          {matches.length > 0 ? (
            matches.map(match => (
              <div key={match.match_id} className={styles.matchCard}>
                <div className={styles.imageContainer}>
                  <img
                    src={match.profile_picture || 'https://via.placeholder.com/80'}
                    alt={match.full_name}
                    onClick={() => setViewId(match.user_id)}
                    style={{ cursor: 'pointer' }}
                  />
                </div>

                <div className={styles.matchDetails}>
                  <h3>{match.full_name}</h3>
                  <p style={{ margin: '4px 0', fontSize: '0.85rem', color: '#777' }}>
                    {[match.age > 0 && match.age + ' years', match.batch_year, match.university].filter(Boolean).join(' - ')}
                  </p>
                  {match.bio && match.bio !== 'Tell us about yourself...' && (
                    <p style={{ margin: '6px 0', color: '#444', overflowWrap: 'anywhere' }}>{match.bio}</p>
                  )}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '8px 0' }}>
                    {(match.interests || '').split(',').map(i => i.trim()).filter(Boolean).map((interest, n) => (
                      <span key={n} style={{ padding: '4px 12px', borderRadius: 14, background: '#f6ecf9', color: '#7a2f7b', fontSize: '0.8rem' }}>
                        {interest}
                      </span>
                    ))}
                  </div>
                  {match.major && <p className={styles.majorText}>🎓 {match.major}</p>}
                  {match.last_message && (
                    <p className={styles.lastMsg}>{match.last_message}</p>
                  )}
                  {match.last_message_time && (
                    <span className={styles.timeLabel}>
                      {new Date(match.last_message_time).toLocaleDateString(undefined, {
                        month: 'short', day: 'numeric'
                      })}
                    </span>
                  )}
                </div>

                <div className={styles.matchActions}>
                  <button
                    className={styles.chatBtn}
                    onClick={() => navigate(`/chat/${match.user_id}`)}
                  >
                    💬 Message
                  </button>
                  <button
                    className={styles.unmatchBtn}
                    onClick={() => handleUnmatch(match.match_id)}
                  >
                    Unmatch
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className={styles.noMatches}>
              <p>💜 No matches yet — keep discovering!</p>
              <button onClick={() => navigate('/discover')}>Go to Discover</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// FIX: was incorrectly exporting as "HomePage"
export default MatchesPage;
