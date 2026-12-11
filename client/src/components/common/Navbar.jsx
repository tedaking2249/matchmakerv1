import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation }      from 'react-router-dom';
import api                                      from '../../api/axios';
import styles                                   from './Navbar.module.css';
import PhotoViewer from './PhotoViewer';
import BottomNav from './BottomNav';

const Navbar = () => {
  const navigate   = useNavigate();
  const location   = useLocation();
  const dropRef    = useRef(null);

  const [showDropdown, setShowDropdown] = useState(false);
  const [unreadCount,  setUnreadCount]  = useState(0);
  // NEW: mobile menu open/close state
  const [mobileOpen,   setMobileOpen]   = useState(false);

  const [user] = useState(() => {
    try   { return JSON.parse(localStorage.getItem('user')) || null; }
    catch { return null; }
  });

  const [savedPicture, setSavedPicture] = useState('');
  useEffect(() => {
    api.get('/users/profile').then(res => setSavedPicture(res.data.profile_picture || '')).catch(() => {});
  }, []);

  const [showPhotos, setShowPhotos] = useState(false);
  const photoChanged = (url) => {
    setSavedPicture(url);
    const saved = JSON.parse(localStorage.getItem('user') || '{}');
    localStorage.setItem('user', JSON.stringify({ ...saved, picture: url, profile_picture: url }));
  };

  /* Fetch unread notification count */
  useEffect(() => {
    const fetchCount = async () => {
      try {
        const res = await api.get('/notifications/unread-count');
        setUnreadCount(res.data.count || 0);
      } catch {
        /* silently fail */
      }
    };
    fetchCount();
    const interval = setInterval(fetchCount, 60000);
    return () => clearInterval(interval);
  }, []);

  const [unreadChats, setUnreadChats] = useState(0);
  useEffect(() => {
    const load = () => api.get('/messages/unread-count')
      .then(res => setUnreadChats(res.data.count || 0))
      .catch(() => {});
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [location.pathname]);

  /* Close dropdown on outside click */
  useEffect(() => {
    const onOutside = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  /* CHANGE: close mobile menu whenever route changes */
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = (e) => {
    e.stopPropagation();
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  };

  /* Helper: active link class */
  const navLinkClass = (path) =>
    `${styles.navLink} ${location.pathname === path ? styles.activeLink : ''}`;

  const navLinks = [
    { to: '/home',          label: '✨ Home' },
    { to: '/discover',      label: '💜 Discover' },
    { to: '/matches',       label: '❤️ Matches' },
    { to: '/chat-list',     label: '💬 Chat', badge: unreadChats },
    { to: '/rooms', label: '\u{1F465} Rooms' },
    { to: '/news', label: '\u{1F4E2} News' },
    { to: '/notifications', label: '🔔 Notifications', badge: unreadCount },
  ];

  return (
    <nav className={styles.navbar}>
      {/* Logo */}
      <div className={styles.navLeft}>
        <Link to="/home" className={styles.logo}>
          <span className={styles.logoIcon}>💜</span> UniMatch
        </Link>
      </div>

      {/* Desktop navigation links */}
      <div className={`${styles.navCenter} ${mobileOpen ? styles.navOpen : ''}`}>
        {navLinks.map(({ to, label, badge }) => (
          <Link key={to} to={to} className={navLinkClass(to)}>
            {label}
            {badge > 0 && (
              <span className={styles.notifBadge}>{badge > 99 ? '99+' : badge}</span>
            )}
          </Link>
        ))}

        {/* Mobile-only: show profile actions inside the drawer */}
        <div className={styles.mobileProfileActions}>
          <Link to="/news" className={styles.navLink}>{'\u{1F4E2}'} News &amp; Admin chat</Link>
          <Link to="/profile"  className={styles.navLink}>👤 My Profile</Link>
          <Link to="/settings" className={styles.navLink}>⚙️ Settings</Link>
          <button onClick={handleLogout} className={styles.mobileLogoutBtn}>
            🚪 Log Out
          </button>
        </div>
      </div>

      {/* Right: profile dropdown (desktop) + hamburger (mobile) */}
      <div className={styles.navRight}>
        {/* Desktop avatar dropdown */}
        <div
          ref={dropRef}
          className={styles.profileWrapper}
          onClick={() => setShowDropdown(prev => !prev)}
        >
          <div className={styles.profileInfo}>
            <span className={styles.userName}>{user?.full_name || user?.name || 'Student'}</span>
            <span className={styles.userUni}>{user?.university || 'University'}</span>
          </div>
          <img
            src={savedPicture || user?.profile_picture || user?.picture || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(user?.full_name || user?.name || 'Student')}
            alt="Profile"
            className={styles.avatar}
            onClick={(e) => { e.stopPropagation(); setShowPhotos(true); }}
          />

          {showDropdown && (
            <div className={styles.dropdownMenu}>
              <Link to="/profile"  className={styles.dropdownItem}>👤 My Profile</Link>
              <Link to="/settings" className={styles.dropdownItem}>⚙️ Settings</Link>
              <div className={styles.divider} />
              <button onClick={handleLogout} className={styles.logoutBtn}>
                🚪 Log Out
              </button>
            </div>
          )}
        </div>

        {/* CHANGE: hamburger toggle button — visible only on mobile */}
        <button
          className={styles.hamburger}
          onClick={() => setMobileOpen(prev => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          <span className={`${styles.bar} ${mobileOpen ? styles.barOpen1 : ''}`} />
          <span className={`${styles.bar} ${mobileOpen ? styles.barOpen2 : ''}`} />
          <span className={`${styles.bar} ${mobileOpen ? styles.barOpen3 : ''}`} />
        </button>
      </div>

      {/* Mobile overlay — tap to close menu */}
      {mobileOpen && (
        <div className={styles.overlay} onClick={() => setMobileOpen(false)} />
      )}
      <BottomNav unreadChats={unreadChats} unreadCount={unreadCount} />
      {showPhotos && <PhotoViewer onClose={() => setShowPhotos(false)} onChange={photoChanged} />}
    </nav>
  );
};

export default Navbar;

