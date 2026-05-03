import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db } from '../../firebase/config';
import {
  collection, addDoc, query,
  orderBy, onSnapshot, serverTimestamp
} from 'firebase/firestore';
import api from '../../api/axios';
import Navbar from '../../components/common/Navbar';
import styles from './ChatPage.module.css';

// FIX: Report reasons including Scam
const REPORT_REASONS = [
  'Scam',
  'Harassment',
  'Offensive Messages',
  'Fake Profile',
  'Inappropriate Behavior',
];

const ChatPage = () => {
  const { receiverId } = useParams();
  const navigate       = useNavigate();

  const [messages,   setMessages]   = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [receiver,   setReceiver]   = useState(null);
  const [isMatched,  setIsMatched]  = useState(null);
  const [sending,    setSending]    = useState(false);
  const [chatError,  setChatError]  = useState('');

  // FIX: Report modal state
  const [showReport,    setShowReport]    = useState(false);
  const [reportReason,  setReportReason]  = useState('');
  const [reportDesc,    setReportDesc]    = useState('');
  const [reportLoading, setReportLoading] = useState(false);
  const [reportSuccess, setReportSuccess] = useState('');
  const [reportError,   setReportError]   = useState('');

  const scrollRef = useRef();
  const unsubRef  = useRef(null); // FIX: store listener ref to avoid duplicates

  const user     = JSON.parse(localStorage.getItem('user') || '{}');
  const senderId = (user?.user_id || user?.id)?.toString();

  // ── Step 1: Verify match ──
  useEffect(() => {
    if (!receiverId) return;
    const verifyMatch = async () => {
      try {
        const res = await api.get(`/matches/check/${receiverId}`);
        setIsMatched(res.data.isMatched);
        if (res.data.isMatched) {
          const matchRes = await api.get('/matches/my-matches');
          const match = matchRes.data.find(
            m => m.user_id?.toString() === receiverId.toString()
          );
          if (match) setReceiver(match);
        }
      } catch (err) {
        console.error('Match check failed:', err);
        setIsMatched(false);
      }
    };
    verifyMatch();
  }, [receiverId]);

  // ── Step 2: Firebase real-time listener ──
  // FIX: cleanup previous listener before creating new one (prevents duplicates)
  useEffect(() => {
    if (!isMatched || !senderId || !receiverId) return;

    // Unsubscribe from any previous listener
    if (unsubRef.current) {
      unsubRef.current();
      unsubRef.current = null;
    }

    const convoId = [senderId, receiverId].sort().join('_');
    const q = query(
      collection(db, 'conversations', convoId, 'messages'),
      orderBy('createdAt', 'asc')
    );

    // FIX: handle snapshot errors explicitly
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setChatError('');
        setMessages(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      },
      (error) => {
        console.error('Firestore listener error:', error);
        setChatError('Chat connection issue. Please refresh the page.');
      }
    );

    unsubRef.current = unsubscribe;

    return () => {
      if (unsubRef.current) {
        unsubRef.current();
        unsubRef.current = null;
      }
    };
  }, [isMatched, senderId, receiverId]);

  // Auto scroll to bottom
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || sending || !isMatched) return;
    setSending(true);
    const convoId = [senderId, receiverId].sort().join('_');
    try {
      await addDoc(collection(db, 'conversations', convoId, 'messages'), {
        text:      newMessage.trim(),
        senderId,
        receiverId,
        createdAt: serverTimestamp(),
      });
      try { await api.post('/notifications/message', { receiverId }); } catch { /* non-critical */ }
      setNewMessage('');
    } catch (error) {
      console.error('Send error:', error);
      setChatError('Failed to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  // FIX: Submit report to backend
  const handleReport = async (e) => {
    e.preventDefault();
    if (!reportReason) { setReportError('Please select a reason.'); return; }
    setReportLoading(true);
    setReportError('');
    try {
      await api.post('/users/report', {
        reported_id: receiverId,
        reason_type: reportReason,
        description: reportDesc,
      });
      setReportSuccess('Report submitted successfully. Our team will review it within 24 hours.');
      setReportReason('');
      setReportDesc('');
      setTimeout(() => {
        setShowReport(false);
        setReportSuccess('');
      }, 3000);
    } catch (err) {
      setReportError(err.response?.data?.error || 'Failed to submit report. Please try again.');
    } finally {
      setReportLoading(false);
    }
  };

  const formatTime = (ts) => {
    if (!ts?.seconds) return '';
    return new Date(ts.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  if (isMatched === null) {
    return (
      <div className={styles.chatWrapper}>
        <Navbar />
        <div className={styles.centerMsg}>Verifying match... 💜</div>
      </div>
    );
  }

  if (!isMatched) {
    return (
      <div className={styles.chatWrapper}>
        <Navbar />
        <div className={styles.notMatched}>
          <div className={styles.notMatchedIcon}>🔒</div>
          <h2>Not matched yet</h2>
          <p>You can only chat with people you have matched with.</p>
          <button onClick={() => navigate('/discover')} className={styles.discoverBtn}>
            Go Discover
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.chatWrapper}>
      <Navbar />
      <div className={styles.chatContainer}>

        {/* Header */}
        <div className={styles.chatHeader}>
          <button className={styles.backBtn} onClick={() => navigate('/chat-list')}>‹</button>
          <img
            src={receiver?.profile_picture || `https://ui-avatars.com/api/?name=${encodeURIComponent(receiver?.full_name || 'User')}&background=b44fdf&color=fff&size=80`}
            alt="avatar"
            className={styles.headerAvatar}
            onError={e => { e.target.src = `https://ui-avatars.com/api/?name=User&background=b44fdf&color=fff&size=80`; }}
          />
          <div className={styles.headerInfo}>
            <h4>{receiver?.full_name || 'Your Match'}</h4>
            <span className={styles.matchedLabel}>💜 Matched</span>
          </div>
          {/* FIX: Report button in chat header */}
          <button
            className={styles.reportBtn}
            onClick={() => { setShowReport(true); setReportError(''); setReportSuccess(''); }}
            title="Report this user"
          >
            <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/>
              <line x1="4" y1="22" x2="4" y2="15"/>
            </svg>
            Report
          </button>
        </div>

        {/* Chat error banner */}
        {chatError && (
          <div className={styles.chatErrorBanner}>
            ⚠️ {chatError}
            <button onClick={() => setChatError('')}>✕</button>
          </div>
        )}

        {/* Messages */}
        <div className={styles.messagesBox}>
          {messages.length === 0 && (
            <div className={styles.emptyChat}>
              <p>Say hello to {receiver?.full_name || 'your match'}! 👋</p>
            </div>
          )}
          {messages.map((msg) => {
            const isMine = msg.senderId === senderId;
            return (
              <div key={msg.id} className={isMine ? styles.sent : styles.received}>
                <div className={styles.bubble}>
                  <span className={styles.msgText}>{msg.text}</span>
                  <span className={styles.time}>{formatTime(msg.createdAt)}</span>
                </div>
              </div>
            );
          })}
          <div ref={scrollRef} />
        </div>

        {/* Input */}
        <form onSubmit={sendMessage} className={styles.inputArea}>
          <input
            value={newMessage}
            onChange={e => setNewMessage(e.target.value)}
            placeholder={`Message ${receiver?.full_name || 'your match'}...`}
            disabled={sending}
            autoFocus
          />
          <button type="submit" disabled={!newMessage.trim() || sending}>
            {sending ? '…' : '➤'}
          </button>
        </form>
      </div>

      {/* FIX: Report Modal */}
      {showReport && (
        <div className={styles.reportOverlay} onClick={() => setShowReport(false)}>
          <div className={styles.reportModal} onClick={e => e.stopPropagation()}>
            <div className={styles.reportModalHeader}>
              <h3>Report {receiver?.full_name || 'User'}</h3>
              <button className={styles.reportCloseBtn} onClick={() => setShowReport(false)}>✕</button>
            </div>

            {reportSuccess ? (
              <div className={styles.reportSuccessMsg}>
                <div style={{ fontSize: '2rem', marginBottom: '10px' }}>✅</div>
                <p>{reportSuccess}</p>
              </div>
            ) : (
              <form onSubmit={handleReport}>
                <p className={styles.reportSubtitle}>
                  Help keep UniMatch safe. Reports are anonymous and reviewed by our team.
                </p>

                {reportError && <div className={styles.reportErrorMsg}>{reportError}</div>}

                <div className={styles.reportReasons}>
                  {REPORT_REASONS.map(reason => (
                    <button
                      key={reason}
                      type="button"
                      className={`${styles.reasonChip} ${reportReason === reason ? styles.reasonChipActive : ''}`}
                      onClick={() => { setReportReason(reason); setReportError(''); }}
                    >
                      {reason === 'Scam' && '💸 '}
                      {reason === 'Harassment' && '🚫 '}
                      {reason === 'Offensive Messages' && '💬 '}
                      {reason === 'Fake Profile' && '🎭 '}
                      {reason === 'Inappropriate Behavior' && '⚠️ '}
                      {reason}
                    </button>
                  ))}
                </div>

                <textarea
                  className={styles.reportTextarea}
                  placeholder="Additional details (optional)..."
                  value={reportDesc}
                  onChange={e => setReportDesc(e.target.value)}
                  rows={3}
                  maxLength={500}
                />
                <div className={styles.reportCharCount}>{reportDesc.length}/500</div>

                <div className={styles.reportModalActions}>
                  <button type="button" className={styles.reportCancelBtn} onClick={() => setShowReport(false)}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={styles.reportSubmitBtn}
                    disabled={!reportReason || reportLoading}
                  >
                    {reportLoading ? 'Submitting…' : 'Submit Report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatPage;
