import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Navbar from '../../components/common/Navbar';
import styles from './ChatList.module.css';

const ChatList = () => {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchMatches = async () => {
      try {
        const res = await api.get('/matches/my-matches');
        setMatches(res.data);
      } catch (err) {
        console.error('Error loading matches:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchMatches();
  }, []);

  return (
    <div className={styles.pageWrapper}>
      <Navbar />
      <div className={styles.container}>
        <h2>Your Conversations</h2>
        {loading && <p className={styles.status}>Loading...</p>}
        <div className={styles.list}>
          {!loading && matches.length === 0 && (
            <div className={styles.emptyState}>
              <p>No matches yet. Keep swiping!</p>
              <button onClick={() => navigate('/discover')}>Go Discover</button>
            </div>
          )}
          {matches.map((match) => (
            <div
              key={match.match_id}
              className={styles.matchItem}
              onClick={() => navigate('/chat/' + match.user_id)}
            >
              <img
                src={match.profile_picture || 'https://via.placeholder.com/60'}
                alt={match.full_name}
              />
              <div className={styles.info}>
                <h4>{match.full_name}</h4>
                <p>Tap to start chatting...</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ChatList;
