import React, { useState, useEffect, useCallback } from 'react';
import AdminSidebar from '../../components/common/AdminSidebar';
import api from '../../api/axios';
import styles from './UserManagement.module.css';

// FIX: Added Pending status
const STATUS_COLORS = {
  Pending:   { bg: '#eff6ff', color: '#2563eb' },
  Active:    { bg: '#f0fdf4', color: '#16a34a' },
  Frozen:    { bg: '#fefce8', color: '#ca8a04' },
  Suspended: { bg: '#fff7ed', color: '#ea580c' },
  Banned:    { bg: '#fef2f2', color: '#dc2626' },
};

// FIX: Added Approve action (sets status Active), added Pending option
const ACTION_OPTIONS = [
  { label: '✅ Approve',  status: 'Active',    forPending: true },
  { label: '❌ Reject',   status: 'Banned',    forPending: true },
  { label: 'Activate',    status: 'Active',    forPending: false },
  { label: 'Freeze',      status: 'Frozen',    forPending: false },
  { label: 'Suspend',     status: 'Suspended', forPending: false },
  { label: 'Ban',         status: 'Banned',    forPending: false },
];

const UserManagement = () => {
  const [users, setUsers]           = useState([]);
  const [total, setTotal]           = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage]             = useState(1);
  const [search, setSearch]         = useState('');
  const [filterStatus, setFilter]   = useState('');
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [openMenu, setOpenMenu]     = useState(null);
  const [updating, setUpdating]     = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  // FIX: pending count badge
  const [pendingCount, setPendingCount] = useState(0);

  const LIMIT = 10;

  const fetchUsers = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data } = await api.get('/admin/users', {
        params: { search, status: filterStatus, page, limit: LIMIT },
      });
      setUsers(data.users);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch { setError('Failed to load users.'); }
    finally { setLoading(false); }
  }, [search, filterStatus, page]);

  // FIX: also fetch pending count for the badge
  const fetchPendingCount = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/users', { params: { status: 'Pending', limit: 1 } });
      setPendingCount(data.total || 0);
    } catch { /* non-critical */ }
  }, []);

  useEffect(() => { fetchUsers(); fetchPendingCount(); }, [fetchUsers, fetchPendingCount]);

  useEffect(() => {
    const handler = () => setOpenMenu(null);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, []);

  const handleStatusChange = async (userId, newStatus) => {
    setUpdating(userId); setOpenMenu(null);
    try {
      await api.patch(`/admin/users/${userId}/status`, { status: newStatus });
      setUsers(prev => prev.map(u => u.user_id === userId ? { ...u, status: newStatus } : u));
      fetchPendingCount();
    } catch { alert('Failed to update user status.'); }
    finally { setUpdating(null); }
  };

  const handleDelete = async (userId) => {
    if (!window.confirm('Are you sure you want to permanently delete this user?')) return;
    setUpdating(userId); setOpenMenu(null);
    try {
      await api.delete(`/admin/users/${userId}`);
      fetchUsers(); fetchPendingCount();
    } catch { alert('Failed to delete user.'); }
    finally { setUpdating(null); }
  };

  return (
    <div className={styles.adminWrapper}>
      <AdminSidebar />
      <main className={styles.mainContent}>
        <header className={styles.pageHeader}>
          <div>
            <h1 className={styles.pageTitle}>User Management</h1>
            <p className={styles.pageSubtitle}>Manage user accounts and permissions</p>
          </div>
          {/* FIX: pending approval badge */}
          {pendingCount > 0 && (
            <button
              className={styles.pendingBadge}
              onClick={() => { setFilter('Pending'); setPage(1); setShowFilters(true); }}
            >
              🔔 {pendingCount} Pending Approval{pendingCount > 1 ? 's' : ''}
            </button>
          )}
        </header>

        {/* Search + Filter */}
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <svg className={styles.searchIcon} width="18" height="18" fill="none" stroke="#aaa" strokeWidth="2" viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input
              type="text"
              placeholder="Search users by name, email, or university..."
              className={styles.searchBar}
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <button className={styles.filterBtn} onClick={() => setShowFilters(!showFilters)}>
            <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
            </svg>
            Filters
          </button>
        </div>

        {showFilters && (
          <div className={styles.filterRow}>
            {['', 'Pending', 'Active', 'Frozen', 'Suspended', 'Banned'].map(s => (
              <button key={s}
                className={`${styles.filterChip} ${filterStatus === s ? styles.filterChipActive : ''}`}
                onClick={() => { setFilter(s); setPage(1); }}
              >
                {s || 'All'}
                {s === 'Pending' && pendingCount > 0 && (
                  <span className={styles.chipBadge}>{pendingCount}</span>
                )}
              </button>
            ))}
          </div>
        )}

        <div className={styles.tableCard}>
          {error && <div className={styles.error}>{error}</div>}
          {loading ? (
            <div className={styles.loading}>Loading users...</div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>USER</th>
                  <th>UNIVERSITY</th>
                  <th>MAJOR</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr><td colSpan={5} className={styles.empty}>No users found.</td></tr>
                ) : users.map(user => {
                  const sc = STATUS_COLORS[user.status] || STATUS_COLORS.Active;
                  const isPending = user.status === 'Pending';
                  // Filter action options based on user's current status
                  const availableActions = ACTION_OPTIONS.filter(a => {
                    if (isPending) return a.forPending;
                    return !a.forPending && a.status !== user.status;
                  });
                  return (
                    <tr key={user.user_id}
                      className={`${updating === user.user_id ? styles.rowUpdating : ''} ${isPending ? styles.rowPending : ''}`}>
                      <td>
                        <div className={styles.userCell}>
                          <img
                            src={user.profile_picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.full_name)}&background=b44fdf&color=fff&size=80`}
                            alt={user.full_name} className={styles.avatar}
                            onError={e => { e.target.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.full_name)}&background=b44fdf&color=fff&size=80`; }}
                          />
                          <div>
                            <div className={styles.userName}>{user.full_name}</div>
                            <div className={styles.userAge}>{user.age} years old</div>
                          </div>
                        </div>
                      </td>
                      <td className={styles.tdText}>{user.university || '—'}</td>
                      <td className={styles.tdText}>{user.major || '—'}</td>
                      <td>
                        <span className={styles.statusBadge} style={{ background: sc.bg, color: sc.color }}>
                          {user.status}
                        </span>
                      </td>
                      <td>
                        <div className={styles.menuWrapper} onClick={e => e.stopPropagation()}>
                          <button className={styles.menuBtn}
                            onClick={() => setOpenMenu(openMenu === user.user_id ? null : user.user_id)}
                            disabled={updating === user.user_id}>⋮</button>
                          {openMenu === user.user_id && (
                            <div className={styles.dropdown}>
                              <div className={styles.dropdownSection}>
                                {isPending ? 'Approval Decision' : 'Change Status'}
                              </div>
                              {availableActions.map(opt => (
                                <button key={opt.status} className={styles.dropdownItem}
                                  onClick={() => handleStatusChange(user.user_id, opt.status)}>
                                  {opt.label}
                                </button>
                              ))}
                              <div className={styles.dropdownDivider} />
                              <button className={`${styles.dropdownItem} ${styles.deleteItem}`}
                                onClick={() => handleDelete(user.user_id)}>
                                Delete User
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>Showing {users.length} of {total} users</span>
          <div className={styles.paginationBtns}>
            <button className={styles.pageBtn} onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
              Previous
            </button>
            <button className={styles.pageBtn} onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>
              Next
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default UserManagement;
