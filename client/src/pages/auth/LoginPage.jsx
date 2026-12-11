import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../hooks/useAuth';
import styles from './AuthPages.module.css';

const LoginPage = () => {
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [pending,  setPending]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [showPwd,  setShowPwd]  = useState(false);

  const { login } = useAuth();
  const navigate  = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setPending(false);
    setLoading(true);

    try {
      const { data } = await api.post('/auth/login', { email, password });

      // Server must return { token, user: { role, ... } }
      if (!data.token) throw new Error('No token returned by server.');
      if (!data.user)  throw new Error('No user object returned by server.');
      if (!data.user.role) throw new Error('User role missing from server response.');

      // Persist session — login() wipes any old localStorage first
      login(data.user, data.token);

      // Hard redirect — avoids React Router state being stale
      if (data.user.role === 'Admin') {
        window.location.href = '/admin';
      } else {
        window.location.href = '/home';
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Login failed.';
      // Show a friendlier pending screen instead of a plain error
      if (err.response?.status === 403 && msg.toLowerCase().includes('pending')) {
        setPending(true);
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  // ── Pending approval screen ──────────────────────────────────────────────
  if (pending) {
    return (
      <div className={styles.authContainer}>
        <div className={styles.authCard} style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '16px' }}>⏳</div>
          <h2 style={{ color: '#6a5acd', marginBottom: '10px' }}>Awaiting Approval</h2>
          <p style={{ color: '#555', lineHeight: 1.6, marginBottom: '16px' }}>
            Your account is still pending admin approval.
            You will be able to log in once an administrator reviews and approves your registration.
          </p>
          <p style={{ color: '#888', fontSize: '0.9rem', marginBottom: '28px' }}>
            This usually takes less than 24 hours. Please check back later.
          </p>
          <button
            className={styles.primaryBtn}
            onClick={() => setPending(false)}
          >
            ← Back to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.authContainer}>
      <form className={styles.authCard} onSubmit={handleSubmit}>
        <div className={styles.headerArea}>
          <h2>Welcome Back 💜</h2>
          <p className={styles.subtitle}>Log in to your UniMatch account</p>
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

        <div className={styles.inputGroup}>
          <label>Password</label>
          <div className={styles.passwordWrapper}>
            <input
              type={showPwd ? 'text' : 'password'}
              placeholder="••••••••"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
            <button
              type="button"
              className={styles.passwordToggle}
              onClick={() => setShowPwd(p => !p)}
            >
              {showPwd ? '🙈' : '👁️'}
            </button>
          </div>
        </div>

        <div style={{ textAlign: 'right', marginTop: '-6px', marginBottom: '14px' }}>
          <Link to="/forgot-password" className={styles.switchLink} style={{ fontSize: '0.85rem' }}>
            Forgot password?
          </Link>
        </div>

        <button type="submit" className={styles.primaryBtn} disabled={loading}>
          {loading ? 'Logging in…' : 'Login'}
        </button>

        <p className={styles.switchText}>
          Don't have an account?{' '}
          <Link to="/register" className={styles.switchLink}>Sign Up</Link>
        </p>
      </form>
    </div>
  );
};

export default LoginPage;
