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
  const navigate = useNavigate();

  const toggleInterest = (interest) => {
    setSelected(prev => 
      prev.includes(interest) 
        ? prev.filter(i => i !== interest) 
        : [...prev, interest]
    );
  };

  const handleSave = async () => {
    try {
      // Save interests as a comma-separated string for the SQL column
      await api.put('/users/profile/interests', { 
        interests: selected.join(',') 
      });
      navigate('/home');
    } catch (err) {
      console.error("Failed to save interests:", err);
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
          disabled={selected.length < 3}
          onClick={handleSave}
        >
          {selected.length < 3 ? `Pick ${3 - selected.length} more` : "Continue to Discovery"}
        </button>
      </div>
    </div>
  );
};

export default InterestPicker;