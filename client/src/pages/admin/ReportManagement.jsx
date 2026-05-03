import React, { useState, useEffect, useCallback } from 'react';
import AdminSidebar from '../../components/common/AdminSidebar';
import api from '../../api/axios';
import styles from './ReportManagement.module.css';

const REASON_COLORS = {
  'Scam':                   { bg: '#fef9c3', color: '#854d0e' },
  'Harassment':             { bg: '#fef2f2', color: '#dc2626' },
  'Offensive Messages':     { bg: '#fff7ed', color: '#ea580c' },
  'Fake Profile':           { bg: '#fefce8', color: '#ca8a04' },
  'Inappropriate Behavior': { bg: '#fdf4ff', color: '#9333ea' },
};

const STATUS_STYLES = {
  Pending:  { bg: '#fff7ed', color: '#ea580c' },
  Resolved: { bg: '#f0fdf4', color: '#16a34a' },
};

const getReasonStyle = (r) => REASON_COLORS[r] || { bg: '#f5f5f5', color: '#555' };
const getStatusStyle = (s) => STATUS_STYLES[s]  || STATUS_STYLES.Pending;

const ReportManagement = () => {
  const [reports, setReports]       = useState([]);
  const [summary, setSummary]       = useState({ Pending: 0, Resolved: 0 });
  const [total, setTotal]           = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage]             = useState(1);
  const [filterStatus, setFilter]   = useState('');
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [selected, setSelected]     = useState(null);
  const [acting, setActing]         = useState(false);
  const [actionSuccess, setActionSuccess] = useState('');

  const LIMIT = 10;

  const fetchReports = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const { data } = await api.get('/admin/reports', {
        params: { status: filterStatus, page, limit: LIMIT },
      });
      setReports(data.reports);
      setSummary({ Pending: 0, Resolved: 0, ...data.summary });
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch { setError('Failed to load reports.'); }
    finally { setLoading(false); }
  }, [filterStatus, page]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  // FIX: action now includes 'warn', 'suspend', 'ban', 'resolve', 'reject'
  const handleAction = async (reportId, status, action) => {
    setActing(true);
    try {
      await api.patch(`/admin/reports/${reportId}/status`, { status, action });
      const actionMessages = {
        warn:    'Warning sent to user.',
        suspend: 'User suspended successfully.',
        ban:     'User banned successfully.',
        resolve: 'Report resolved.',
        reject:  'Report dismissed.',
      };
      setActionSuccess(actionMessages[action] || 'Action completed.');
      setTimeout(() => {
        setSelected(null);
        setActionSuccess('');
        fetchReports();
      }, 1500);
    } catch { alert('Failed to update report.'); }
    finally { setActing(false); }
  };

  const formatDate = (d) =>
    new Date(d).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' });

  const avatarUrl = (name, bg) =>
    `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${bg}&color=fff&size=80`;

  return (
    <div className={styles.adminWrapper}>
      <AdminSidebar />
      <main className={styles.mainContent}>
        <header className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Report Management</h1>
          <p className={styles.pageSubtitle}>Review and action user safety reports</p>
        </header>

        {/* Summary Cards */}
        <div className={styles.summaryGrid}>
          <div className={`${styles.summaryCard} ${filterStatus === 'Pending' ? styles.summaryCardActive : ''}`}
            onClick={() => { setFilter('Pending'); setPage(1); }}>
            <div>
              <div className={styles.summaryLabel}>Pending</div>
              <div className={styles.summaryValue} style={{ color: '#ea580c' }}>{summary.Pending}</div>
            </div>
            <div className={styles.summaryIcon} style={{ background: '#fff7ed' }}>
              <svg width="22" height="22" fill="none" stroke="#ea580c" strokeWidth="2" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
          </div>

          <div className={`${styles.summaryCard} ${filterStatus === '' ? styles.summaryCardActive : ''}`}
            onClick={() => { setFilter(''); setPage(1); }}>
            <div>
              <div className={styles.summaryLabel}>All Reports</div>
              <div className={styles.summaryValue} style={{ color: '#3b82f6' }}>{summary.Pending + summary.Resolved}</div>
            </div>
            <div className={styles.summaryIcon} style={{ background: '#eff6ff' }}>
              <svg width="22" height="22" fill="none" stroke="#3b82f6" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
              </svg>
            </div>
          </div>

          <div className={`${styles.summaryCard} ${filterStatus === 'Resolved' ? styles.summaryCardActive : ''}`}
            onClick={() => { setFilter('Resolved'); setPage(1); }}>
            <div>
              <div className={styles.summaryLabel}>Resolved</div>
              <div className={styles.summaryValue} style={{ color: '#16a34a' }}>{summary.Resolved}</div>
            </div>
            <div className={styles.summaryIcon} style={{ background: '#f0fdf4' }}>
              <svg width="22" height="22" fill="none" stroke="#16a34a" strokeWidth="2" viewBox="0 0 24 24">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
          </div>
        </div>

        {/* Filter chips */}
        <div className={styles.filterRow}>
          {[{ label: 'All', value: '' }, { label: 'Pending', value: 'Pending' }, { label: 'Resolved', value: 'Resolved' }]
            .map(f => (
              <button key={f.value}
                className={`${styles.filterChip} ${filterStatus === f.value ? styles.filterChipActive : ''}`}
                onClick={() => { setFilter(f.value); setPage(1); }}>
                {f.label}
              </button>
            ))}
        </div>

        {error && <div className={styles.error}>{error}</div>}
        {loading ? (
          <div className={styles.loading}>Loading reports...</div>
        ) : (
          <div className={styles.reportList}>
            {reports.length === 0 ? (
              <div className={styles.empty}>No reports found.</div>
            ) : reports.map(r => {
              const rc = getReasonStyle(r.reason_type);
              const sc = getStatusStyle(r.status);
              return (
                <div key={r.report_id} className={styles.reportCard}>
                  <div className={styles.reportUsers}>
                    <div className={styles.reportUser}>
                      <img src={r.reporter_picture || avatarUrl(r.reporter_name, '4a90e2')} alt={r.reporter_name}
                        className={styles.reportAvatar}
                        onError={e => { e.target.src = avatarUrl(r.reporter_name, '4a90e2'); }} />
                      <div>
                        <div className={styles.reportUserName}>{r.reporter_name}</div>
                        <div className={styles.reportUserRole}>Reporter</div>
                      </div>
                    </div>
                    <span className={styles.arrow}>→</span>
                    <div className={styles.reportUser}>
                      <img src={r.reported_picture || avatarUrl(r.reported_name, 'e91e8c')} alt={r.reported_name}
                        className={styles.reportAvatar}
                        onError={e => { e.target.src = avatarUrl(r.reported_name, 'e91e8c'); }} />
                      <div>
                        <div className={styles.reportUserName}>{r.reported_name}</div>
                        <div className={styles.reportUserRole}>Reported</div>
                        <span className={styles.reportedStatus} style={{ ...getStatusStyle(r.reported_user_status) }}>
                          {r.reported_user_status}
                        </span>
                      </div>
                    </div>
                    <button className={styles.viewBtn} onClick={() => setSelected(r)}>
                      <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                      </svg>
                      View & Act
                    </button>
                  </div>
                  <div className={styles.reportMeta}>
                    <span className={styles.reasonTag} style={{ background: rc.bg, color: rc.color }}>{r.reason_type}</span>
                    <span className={styles.statusTag} style={{ background: sc.bg, color: sc.color }}>{r.status}</span>
                    <span className={styles.dateTag}>{formatDate(r.created_at)}</span>
                  </div>
                  {r.description && <p className={styles.reportDesc}>{r.description}</p>}
                </div>
              );
            })}
          </div>
        )}

        <div className={styles.pagination}>
          <span className={styles.paginationInfo}>Showing {reports.length} of {total} reports</span>
          <div className={styles.paginationBtns}>
            <button className={styles.pageBtn} onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</button>
            <button className={styles.pageBtn} onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}>Next</button>
          </div>
        </div>
      </main>

      {/* Detail Modal */}
      {selected && (
        <div className={styles.modalOverlay} onClick={() => setSelected(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>Report Details</h2>
              <button className={styles.closeBtn} onClick={() => setSelected(null)}>×</button>
            </div>

            {actionSuccess ? (
              <div className={styles.actionSuccessMsg}>
                <div style={{ fontSize: '2rem', marginBottom: '10px' }}>✅</div>
                <p>{actionSuccess}</p>
              </div>
            ) : (
              <>
                <div className={styles.modalUsers}>
                  <div className={styles.modalUserBox}>
                    <div className={styles.modalUserLabel}>REPORTER</div>
                    <div className={styles.modalUserRow}>
                      <img src={selected.reporter_picture || avatarUrl(selected.reporter_name, '4a90e2')}
                        alt={selected.reporter_name} className={styles.modalAvatar}
                        onError={e => { e.target.src = avatarUrl(selected.reporter_name, '4a90e2'); }} />
                      <div>
                        <div className={styles.modalUserName}>{selected.reporter_name}</div>
                        <div className={styles.modalUserUniv}>{selected.reporter_university || '—'}</div>
                      </div>
                    </div>
                  </div>
                  <div className={styles.modalUserBox}>
                    <div className={styles.modalUserLabel}>REPORTED USER</div>
                    <div className={styles.modalUserRow}>
                      <img src={selected.reported_picture || avatarUrl(selected.reported_name, 'e91e8c')}
                        alt={selected.reported_name} className={styles.modalAvatar}
                        onError={e => { e.target.src = avatarUrl(selected.reported_name, 'e91e8c'); }} />
                      <div>
                        <div className={styles.modalUserName}>{selected.reported_name}</div>
                        <div className={styles.modalUserUniv}>{selected.reported_university || '—'}</div>
                        <span className={styles.reportedStatus} style={{ ...getStatusStyle(selected.reported_user_status), marginTop: 4 }}>
                          {selected.reported_user_status}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.modalSection}>
                  <div className={styles.modalLabel}>REASON</div>
                  <span className={styles.reasonTag} style={{ background: getReasonStyle(selected.reason_type).bg, color: getReasonStyle(selected.reason_type).color }}>
                    {selected.reason_type}
                  </span>
                </div>

                {selected.description && (
                  <div className={styles.modalSection}>
                    <div className={styles.modalLabel}>DESCRIPTION</div>
                    <div className={styles.modalDesc}>{selected.description}</div>
                  </div>
                )}

                <div className={styles.modalSection}>
                  <div className={styles.modalLabel}>STATUS</div>
                  <span className={styles.statusTag} style={{ background: getStatusStyle(selected.status).bg, color: getStatusStyle(selected.status).color }}>
                    {selected.status}
                  </span>
                </div>

                <div className={styles.modalSection}>
                  <div className={styles.modalLabel}>REPORTED ON</div>
                  <div className={styles.modalDate}>{formatDate(selected.created_at)}</div>
                </div>

                {selected.status !== 'Resolved' && (
                  <>
                    <div className={styles.modalActionsLabel}>TAKE ACTION</div>
                    {/* FIX: Added Warn and Suspend actions */}
                    <div className={styles.modalActions}>
                      <button className={styles.rejectBtn}
                        onClick={() => handleAction(selected.report_id, 'Resolved', 'reject')} disabled={acting}>
                        <span>✕</span> Dismiss
                      </button>
                      <button className={styles.warnBtn}
                        onClick={() => handleAction(selected.report_id, 'Resolved', 'warn')} disabled={acting}>
                        ⚠️ Warn
                      </button>
                      <button className={styles.suspendBtn}
                        onClick={() => handleAction(selected.report_id, 'Resolved', 'suspend')} disabled={acting}>
                        ⏸ Suspend
                      </button>
                      <button className={styles.banBtn}
                        onClick={() => handleAction(selected.report_id, 'Resolved', 'ban')} disabled={acting}>
                        <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
                        </svg>
                        Ban
                      </button>
                    </div>
                  </>
                )}
                {selected.status === 'Resolved' && (
                  <div className={styles.resolvedNote}>This report has already been resolved.</div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportManagement;
