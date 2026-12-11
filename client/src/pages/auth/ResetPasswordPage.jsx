import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import styles from './AuthPages.module.css';

const ResetPasswordPage = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirm,  setConfirm]  = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [error,    setError]    = useState('');
  const [done,     setDone]     = useState('');
  const [loading,  setLoading]  = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) return setError('Password must be at least 6 characters.');
    if (password !== confirm) return setError('Passwords do not match.');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/reset-password', { token, password });
      setDone(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className={styles.authContainer}>
        <div className={styles.authCard} style={{ textAlign: 'center' }}>
          <h2 style={{ color: '#6a5acd', marginBottom: '10px' }}>Invalid link</h2>
          <p style={{ color: '#555', marginBottom: '28px' }}>This reset link is missing its code. Please request a new one.</p>
          <Link to="/forgot-password" className={styles.primaryBtn} style={{ display: 'block', textDecoration: 'none' }}>
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className={styles.authContainer}>
        <div className={styles.authCard} style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '16px' }}>✅</div>
          <h2 style={{ color: '#6a5acd', marginBottom: '10px' }}>Password changed</h2>
          <p style={{ color: '#555', marginBottom: '28px' }}>{done}</p>
          <Link to="/login" className={styles.primaryBtn} style={{ display: 'block', textDecoration: 'none' }}>
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.authContainer}>
      <form className={styles.authCard} onSubmit={handleSubmit}>
        <div className={styles.headerArea}>
          <h2>Set a New Password 🔒</h2>
          <p className={styles.subtitle}>Choose a password you haven't used before</p>
        </div>

        {error && (
          <div className={styles.errorMsg}>
            {error}
            {error.includes('expired') && (
              <> <Link to="/forgot-password" className={styles.switchLink}>Request a new link</Link></>
            )}
          </div>
        )}

        <div className={styles.inputGroup}>
          <label>New password</label>
          <div className={styles.passwordWrapper}>
            <input
              type={showPwd ? 'text' : 'password'}
              placeholder="At least 6 characters"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
            <button type="button" className={styles.passwordToggle} onClick={() => setShowPwd(p => !p)}>
              {showPwd ? '🙈' : '👁️'}
            </button>
          </div>
        </div>

        <div className={styles.inputGroup}>
          <label>Confirm password</label>
          <input
            type={showPwd ? 'text' : 'password'}
            placeholder="Type it again"
            required
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
          />
        </div>

        <button type="submit" className={styles.primaryBtn} disabled={loading}>
          {loading ? 'Saving…' : 'Change Password'}
        </button>
      </form>
    </div>
  );
};

export default ResetPasswordPage;
