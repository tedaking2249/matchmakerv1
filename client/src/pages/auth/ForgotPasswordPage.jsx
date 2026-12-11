import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import styles from './AuthPages.module.css';

const ForgotPasswordPage = () => {
  const [email,   setEmail]   = useState('');
  const [error,   setError]   = useState('');
  const [sent,    setSent]    = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setSent(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className={styles.authContainer}>
        <div className={styles.authCard} style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '16px' }}>📧</div>
          <h2 style={{ color: '#6a5acd', marginBottom: '10px' }}>Check your email</h2>
          <p style={{ color: '#555', lineHeight: 1.6, marginBottom: '8px' }}>{sent}</p>
          <p style={{ color: '#888', fontSize: '0.9rem', marginBottom: '28px' }}>
            The link expires in 30 minutes. Check your spam folder if you don't see it.
          </p>
          <Link to="/login" className={styles.primaryBtn} style={{ display: 'block', textDecoration: 'none' }}>
            ← Back to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.authContainer}>
      <form className={styles.authCard} onSubmit={handleSubmit}>
        <div className={styles.headerArea}>
          <h2>Forgot Password? 🔑</h2>
          <p className={styles.subtitle}>Enter your email and we'll send you a reset link</p>
        </div>

        {error && <div className={styles.errorMsg}>{error}</div>}

        <div className={styles.inputGroup}>
          <label>Email</label>
          <input
            type="email"
            placeholder="your@email.com"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
          />
        </div>

        <button type="submit" className={styles.primaryBtn} disabled={loading}>
          {loading ? 'Sending…' : 'Send Reset Link'}
        </button>

        <p className={styles.switchText}>
          Remembered it?
          <Link to="/login" className={styles.switchLink}>Log In</Link>
        </p>
      </form>
    </div>
  );
};

export default ForgotPasswordPage;
