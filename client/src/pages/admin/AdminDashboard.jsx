import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from '../../components/common/AdminSidebar';
import api from '../../api/axios';
import styles from './AdminDashboard.module.css';

const formatTimeAgo = (dateStr) => {
  const diff = (Date.now() - new Date(dateStr)) / 1000;
  if (diff < 60)    return 'Just now';
  if (diff < 3600)  return `${Math.floor(diff / 60)} minutes ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} hours ago`;
  return `${Math.floor(diff / 86400)} days ago`;
};

const StatCard = ({ icon, color, value, label, trend, alert }) => (
  <div className={`${styles.statCard} ${alert ? styles.statCardAlert : ''}`}>
    <div className={styles.statIcon} style={{ background: color }}>{icon}</div>
    <div className={styles.statInfo}>
      {trend !== undefined && (
        <div className={styles.statTrend} style={{ color: trend >= 0 ? '#22c55e' : '#ef4444' }}>
          {trend >= 0 ? '↗' : '↘'} {trend >= 0 ? '+' : ''}{trend}%
        </div>
      )}
      <div className={styles.statValue}>{value}</div>
      <div className={styles.statLabel}>{label}</div>
    </div>
  </div>
);

const AdminDashboard = () => {
  const [stats,   setStats]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const { data } = await api.get('/admin/stats');
        setStats(data);
      } catch { setError('Failed to load dashboard data.'); }
      finally { setLoading(false); }
    };
    fetchStats();
  }, []);

  return (
    <div className={styles.adminWrapper}>
      <AdminSidebar />
      <main className={styles.mainContent}>
        <header className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Admin Dashboard</h1>
          <p className={styles.pageSubtitle}>Platform overview and activity</p>
        </header>

        {loading && <div className={styles.loading}>Loading dashboard...</div>}
        {error   && <div className={styles.error}>{error}</div>}

        {stats && (
          <>
            {/* FIX: Pending approval alert banner */}
            {stats.pendingUsers > 0 && (
              <div className={styles.pendingAlert}>
                <span>🔔 <strong>{stats.pendingUsers}</strong> user{stats.pendingUsers > 1 ? 's' : ''} waiting for account approval</span>
                <button onClick={() => navigate('/admin/users?status=Pending')} className={styles.pendingAlertBtn}>
                  Review Now →
                </button>
              </div>
            )}

            {/* Stat Cards */}
            <section className={styles.statsGrid}>
              <StatCard
                color="linear-gradient(135deg, #4a90e2, #357abd)"
                icon={<svg width="22" height="22" fill="white" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/></svg>}
                value={stats.totalUsers} label="Total Users" trend={12} />
              {/* FIX: Show pendingUsers as a stat card */}
              <StatCard
                color="linear-gradient(135deg, #2563eb, #1d4ed8)"
                icon={<svg width="22" height="22" fill="none" stroke="white" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
                value={stats.pendingUsers} label="Pending Approval"
                alert={stats.pendingUsers > 0} />
              <StatCard
                color="linear-gradient(135deg, #e91e8c, #c2185b)"
                icon={<svg width="22" height="22" fill="white" viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>}
                value={stats.activeMatches} label="Active Matches" trend={8} />
              <StatCard
                color="linear-gradient(135deg, #ef4444, #dc2626)"
                icon={<svg width="22" height="22" fill="white" viewBox="0 0 24 24"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>}
                value={stats.pendingReports} label="Pending Reports" trend={-5} />
            </section>

            {/* Middle Row */}
            <section className={styles.midRow}>
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>User Growth (Last 7 Days)</h3>
                <div className={styles.barChart}>
                  {stats.userGrowth.length === 0 ? (
                    <p className={styles.emptyMsg}>No growth data yet.</p>
                  ) : (
                    <div className={styles.bars}>
                      {stats.userGrowth.map((d, i) => {
                        const max = Math.max(...stats.userGrowth.map(x => x.count), 1);
                        const height = Math.max((d.count / max) * 120, 6);
                        return (
                          <div key={i} className={styles.barWrapper}>
                            <div className={styles.barTooltip}>{d.count}</div>
                            <div className={styles.bar} style={{ height }} />
                            <span className={styles.barLabel}>
                              {new Date(d.day).toLocaleDateString('en', { weekday: 'short' })}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Recent Activity</h3>
                <div className={styles.activityList}>
                  {stats.recentActivity.length === 0 ? (
                    <p className={styles.emptyMsg}>No recent activity.</p>
                  ) : stats.recentActivity.map((item, i) => (
                    <div key={i} className={styles.activityItem}>
                      <span className={styles.activityDot} />
                      <div>
                        <span className={styles.activityName}>{item.full_name}</span>
                        <span className={styles.activityEvent}> {item.event_type}</span>
                        <div className={styles.activityTime}>{formatTimeAgo(item.event_time)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Bottom Row */}
            <section className={styles.bottomRow}>
              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Account Status</h3>
                <div className={styles.statusList}>
                  {[
                    { label: 'Pending',   color: '#2563eb', key: 'Pending' },
                    { label: 'Active',    color: '#22c55e', key: 'Active' },
                    { label: 'Frozen',    color: '#f59e0b', key: 'Frozen' },
                    { label: 'Suspended', color: '#f97316', key: 'Suspended' },
                    { label: 'Banned',    color: '#ef4444', key: 'Banned' },
                  ].map(s => (
                    <div key={s.key} className={styles.statusRow}>
                      <span className={styles.statusDot} style={{ background: s.color }} />
                      <span className={styles.statusLabel}>{s.label}</span>
                      <span className={styles.statusCount}>{stats.accountStatus[s.key] ?? 0}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Match Statistics</h3>
                <div className={styles.matchStatsList}>
                  <div className={styles.matchRow}><span>Total Matches</span><span>{stats.matchStats.total}</span></div>
                  <div className={styles.matchRow}><span>Today</span><span className={styles.green}>+{stats.matchStats.today}</span></div>
                  <div className={styles.matchRow}><span>This Week</span><span className={styles.green}>+{stats.matchStats.thisWeek}</span></div>
                  <div className={styles.matchRow}><span>Match Rate</span><span>{stats.matchStats.matchRate}%</span></div>
                </div>
              </div>

              <div className={styles.card}>
                <h3 className={styles.cardTitle}>Report Statistics</h3>
                <div className={styles.matchStatsList}>
                  <div className={styles.matchRow}><span>Pending</span><span className={styles.orange}>{stats.reportStats.Pending ?? 0}</span></div>
                  <div className={styles.matchRow}><span>Resolved</span><span className={styles.green}>{stats.reportStats.Resolved ?? 0}</span></div>
                  <div className={styles.matchRow}>
                    <span>Response Time</span>
                    <span>{stats.avgResponseHours > 0 ? `${stats.avgResponseHours}h avg` : 'N/A'}</span>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default AdminDashboard;
