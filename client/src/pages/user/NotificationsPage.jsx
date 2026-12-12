import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import styles from './NotificationsPage.module.css';

const NotificationsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await api.get('/notifications');
        setNotifications(res.data);
      } catch (error) {
        console.error('Failed to load notifications:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchNotifications();
  }, []);

  const markAsRead = async (id) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => n.notification_id === id ? { ...n, is_read: 1 } : n)
      );
    } catch {
      console.warn('Could not mark as read.');
    }
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/mark-all-read');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
    } catch {
      console.warn('Could not mark all as read.');
    }
  };

  const targetFor = (n) => {
    const text = n.content || '';
    if (/from the admin/i.test(text)) return '/news?chat=admin';
    if (/liked your profile/i.test(text)) return '/likes';
    if (/^announcement/i.test(text)) return '/news';
    if (n.notification_type === 'Match') return '/matches';
    if (n.notification_type === 'Message') return '/chat-list';
    return null;
  };

  const openNotification = (n) => {
    if (!n.is_read) markAsRead(n.notification_id);
    const to = targetFor(n);
    if (to) navigate(to);
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  // Map type → icon and label
  const typeIcon = { Match: '💜', Message: '💬', System: '🔔' };
  const typeLabel = {
    Match:   "It's a Match! A mystery student liked you back.",
    Message: 'You have a new message.',
    System:  'New activity on your profile.',
  };

  if (loading) {
    return (
      <div className={styles.pageWrapper}>
        <Navbar />
        <div className={styles.container}>
          <p style={{ color: '#aaa', textAlign: 'center', marginTop: 60 }}>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.pageWrapper}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.headerSection}>
          <div>
            <h2>Your Activity 🔔</h2>
            <p className={styles.subtext}>Stay updated on your matches and messages.</p>
          </div>
          {unreadCount > 0 && (
            <button className={styles.markAllBtn} onClick={markAllRead}>
              Mark all as read
            </button>
          )}
        </div>

        <div className={styles.list}>
          {notifications.length > 0 ? (
            notifications.map(n => (
              <div
                key={n.notification_id}
                className={`${styles.item} ${n.is_read ? styles.read : styles.unread}`}
                onClick={() => openNotification(n)}
                style={{ cursor: 'pointer' }}
              >
                <div className={styles.icon}>
                  {typeIcon[n.notification_type] || '🔔'}
                </div>
                <div className={styles.content}>
                  <p className={styles.notifText}>
                    {n.content || typeLabel[n.notification_type] || 'New notification.'}
                  </p>
                  <span className={styles.date}>
                    {new Date(n.created_at).toLocaleDateString(undefined, {
                      month: 'short', day: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })}
                  </span>
                </div>
                {!n.is_read && <div className={styles.unreadDot} />}
              </div>
            ))
          ) : (
            <div className={styles.emptyState}>
              <p className={styles.empty}>No notifications yet. Keep swiping! 💜</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default NotificationsPage;