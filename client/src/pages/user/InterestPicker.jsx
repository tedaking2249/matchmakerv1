import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import styles from './InterestPicker.module.css';

const PREDEFINED_INTERESTS = [
  "💻 Coding", "⚽ Football", "🎵 Music", "📚 Reading",
  "🎮 Gaming", "🎨 Art", "📸 Photography", "✈️ Travel",
  "🍿 Movies", "🍳 Cooking", "🏋️ Gym", "♟️ Chess"
];

const InterestPicker = () => {
  const [selected, setSelected] = useState([]);
  const [saving, setSaving]     = useState(false);
  const navigate = useNavigate();

  const toggleInterest = (interest) => {
    setSelected(prev =>
      prev.includes(interest)
        ? prev.filter(i => i !== interest)
        : [...prev, interest]
    );
  };

  const handleSave = async () => {
    if (selected.length < 3) return;
    setSaving(true);
    try {
      await api.put('/users/profile/interests', {
        interests: selected.join(',')
      });
      navigate('/home');
    } catch (err) {
      console.error('Failed to save interests:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <h1>What are you into? 💜</h1>
        <p>Pick at least 3 to find your mystery match.</p>

        <div className={styles.tagGrid}>
          {PREDEFINED_INTERESTS.map(interest => (
            <button
              key={interest}
              className={selected.includes(interest) ? styles.activeTag : styles.tag}
              onClick={() => toggleInterest(interest)}
            >
              {interest}
            </button>
          ))}
        </div>

        <button
          className={styles.saveBtn}
          disabled={selected.length < 3 || saving}
          onClick={handleSave}
        >
          {saving
            ? 'Saving...'
            : selected.length < 3
              ? `Pick ${3 - selected.length} more`
              : 'Continue to Discovery'}
        </button>
      </div>
    </div>
  );
};

export default InterestPicker;