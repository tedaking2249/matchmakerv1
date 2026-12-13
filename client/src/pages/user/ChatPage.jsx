import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import useChatKey from '../../hooks/useChatKey';
import ChatLock from '../../components/common/ChatLock';
import { encryptMessage, decryptMessage } from '../../utils/e2ee';
import Navbar from '../../components/common/Navbar';
import styles from './ChatPage.module.css';
import PhotoViewer from '../../components/common/PhotoViewer';
import MediaControls from '../../components/chat/MediaControls';
import EncryptedMedia, { parseMedia } from '../../components/chat/EncryptedMedia';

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
  const [showPhotos, setShowPhotos] = useState(false);
  const navigate       = useNavigate();

  const [messages,   setMessages]   = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [receiver,   setReceiver]   = useState(null);
  const [isMatched,  setIsMatched]  = useState(null);
  const [sending,    setSending]    = useState(false);
  const [chatError,  setChatError]  = useState('');
  const [otherTyping, setOtherTyping] = useState(false);
  const lastTypingPing = useRef(0);
  const [editingId, setEditingId] = useState(null);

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

  const chat = useChatKey(senderId, receiverId, receiver?.match_id);
  const chatSecret = chat.key;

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
  const toMessage = (m) => ({
    id: m.message_id,
    text: m.message_text,
    senderId: String(m.sender_id),
    isRead: Number(m.is_read) === 1,
    edited: Boolean(m.edited_at),
    createdAt: { seconds: new Date(m.sent_at).getTime() / 1000 },
  });

  const readMessage = async (m) => {
    const { text, encrypted } = await decryptMessage(chatSecret, m.message_text, m.sender_id);
    return { ...toMessage(m), text, encrypted };
  };

  // A short fingerprint so we only re-render when something actually changed
  // (new message OR a message became "read")
  const signature = (list) =>
    list.length + ':' + (list.at(-1)?.id) + ':' + list.filter(m => m.isRead).length + ':' + list.reduce((n, m) => n + m.text.length, 0);

  // Check for new messages, read receipts and typing every 3 seconds
  useEffect(() => {
    if (!isMatched || !receiver?.match_id || !chatSecret) return;
    let active = true;
    let timer;
    const load = async () => {
      try {
        const [res, typingRes] = await Promise.all([
          api.get('/messages/' + receiver.match_id),
          api.get(`/messages/${receiver.match_id}/typing`).catch(() => ({ data: { typing: false } })),
        ]);
        if (!active) return;
        const next = await Promise.all(res.data.map(readMessage));
        if (!active) return;
        setMessages(prev => (signature(prev) === signature(next) ? prev : next));
        setOtherTyping(Boolean(typingRes.data?.typing));
        setChatError('');
      } catch {
        if (active) setChatError('Chat connection issue. Retrying...');
      }
      if (active) timer = setTimeout(load, 3000);
    };
    setMessages([]);
    load();
    return () => { active = false; clearTimeout(timer); };
  }, [isMatched, receiver?.match_id, chatSecret]);

  const list = (text) => (text || '').split(',').map(i => i.trim()).filter(Boolean);
  const mine = list(user?.interests).map(i => i.toLowerCase());
  const shared = list(receiver?.interests).filter(i => mine.includes(i.toLowerCase()));
  const icebreakers = [
    ...shared.slice(0, 2).map(i => 'I see we both like ' + i + '. How did you get into it?'),
    'What is the best part of your week so far?',
    'What is your favorite spot around campus?',
  ];

  const handleBlock = async () => {
    if (!window.confirm('Block this user? Your match and messages will be deleted. Report them first if needed.')) return;
    try {
      await api.post('/users/block', { blocked_id: receiverId });
      navigate('/chat-list');
    } catch {
      setChatError('Could not block this user. Please try again.');
    }
  };

  // Auto scroll to bottom
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, otherTyping]);

  // Tell the server "I'm typing" — at most once every 2 seconds
  const handleTyping = (value) => {
    setNewMessage(value);
    if (!receiver?.match_id || !value.trim()) return;
    const now = Date.now();
    if (now - lastTypingPing.current < 2000) return;
    lastTypingPing.current = now;
    api.post(`/messages/${receiver.match_id}/typing`, { typing: true }).catch(() => {});
  };

  const stopTyping = () => {
    if (!receiver?.match_id || !lastTypingPing.current) return;
    lastTypingPing.current = 0;
    api.post(`/messages/${receiver.match_id}/typing`, { typing: false }).catch(() => {});
  };

  // Index of my last message that the other person has read — "Seen" shows under it
  const lastSeenIndex = messages.reduce(
    (found, m, i) => (m.senderId === senderId && m.isRead ? i : found), -1
  );

  const startEdit = (msg) => {
    setEditingId(msg.id);
    setNewMessage(msg.text);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setNewMessage('');
  };

  const saveEdit = async () => {
    setSending(true);
    try {
      const text = newMessage.trim();
      await api.put('/messages/' + editingId, { messageText: await encryptMessage(chatSecret, text, senderId) });
      setMessages(prev => prev.map(m => (m.id === editingId ? { ...m, text, edited: true, encrypted: true } : m)));
      cancelEdit();
    } catch {
      setChatError('Could not edit the message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const deleteMessage = async (id) => {
    if (!window.confirm('Delete this message for both of you?')) return;
    try {
      await api.delete('/messages/' + id);
      setMessages(prev => prev.filter(m => m.id !== id));
      if (editingId === id) cancelEdit();
    } catch {
      setChatError('Could not delete the message. Please try again.');
    }
  };

  const sendMedia = async (text) => {
    const messageText = await encryptMessage(chatSecret, text, senderId);
    const res = await api.post('/messages/send', { matchId: receiver.match_id, messageText });
    const sent = await readMessage(res.data);
    setMessages(prev => (prev.some(m => m.id === res.data.message_id) ? prev : [...prev, sent]));
  };

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || sending || !isMatched || !receiver?.match_id) return;
    if (editingId) { await saveEdit(); return; }
    setSending(true);
    try {
      const messageText = await encryptMessage(chatSecret, newMessage.trim(), senderId);
      const res = await api.post('/messages/send', { matchId: receiver.match_id, messageText });
      const sent = await readMessage(res.data);
      setMessages(prev => (prev.some(m => m.id === res.data.message_id) ? prev : [...prev, sent]));
      setNewMessage('');
      stopTyping();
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

  if (!chatSecret) {
    return (
      <div className={styles.chatWrapper}>
        <Navbar />
        <ChatLock status={chat.status} unlock={chat.unlock} retry={chat.retry} />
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
            onClick={() => setShowPhotos(true)}
            style={{ cursor: 'pointer' }}
            onError={e => { e.target.src = `https://ui-avatars.com/api/?name=User&background=b44fdf&color=fff&size=80`; }}
          />
          {showPhotos && <PhotoViewer userId={receiverId} onClose={() => setShowPhotos(false)} />}
          <div className={styles.headerInfo}>
            <h4>{receiver?.full_name || 'Your Match'}</h4>
            {otherTyping
              ? <span className={styles.typingLabel}>typing…</span>
              : <span className={styles.matchedLabel}>💜 Matched</span>}
          </div>
          <button type="button" className={styles.blockBtn} onClick={handleBlock}>Block</button>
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
              {icebreakers.map(text => (
                <button key={text} type="button" className={styles.icebreaker} onClick={() => setNewMessage(text)}>
                  {text}
                </button>
              ))}
            </div>
          )}
          {messages.map((msg, i) => {
            const isMine = msg.senderId === senderId;
            return (
              <div key={msg.id} className={isMine ? styles.sent : styles.received}>
                <div className={styles.bubble}>
                  <span className={styles.msgText}>{parseMedia(msg.text) ? <EncryptedMedia meta={parseMedia(msg.text)} secret={chatSecret} senderId={msg.senderId} /> : msg.text}{msg.edited && <em style={{ opacity: 0.7, fontSize: '0.75em' }}> (edited)</em>}{!msg.encrypted && <em style={{ opacity: 0.7, fontSize: '0.75em' }}> (not encrypted)</em>}</span>
                  <span className={styles.time}>
                    {formatTime(msg.createdAt)}
                    {isMine && (
                      <span
                        className={msg.isRead ? styles.tickRead : styles.tick}
                        title={msg.isRead ? 'Seen' : 'Delivered'}
                      >
                        {msg.isRead ? ' ✓✓' : ' ✓'}
                      </span>
                    )}
                  </span>
                </div>
                {isMine && (
                  <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', padding: '2px 6px' }}>
                    {(parseMedia(msg.text) ? ['Delete'] : ['Edit', 'Delete']).map(label => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => (label === 'Edit' ? startEdit(msg) : deleteMessage(msg.id))}
                        style={{ background: 'none', border: 'none', padding: 0, color: 'inherit', opacity: 0.6, fontSize: '0.72rem', textDecoration: 'underline', cursor: 'pointer' }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {isMine && i === lastSeenIndex && <div className={styles.seenLabel}>Seen</div>}
              </div>
            );
          })}
          {otherTyping && (
            <div className={styles.received}>
              <div className={`${styles.bubble} ${styles.typingBubble}`} aria-label="typing">
                <span /><span /><span />
              </div>
            </div>
          )}
          <div ref={scrollRef} />
        </div>

        {/* Input */}
        <form onSubmit={sendMessage} className={styles.inputArea}>
          <MediaControls secret={chatSecret} senderId={senderId} matchId={receiver?.match_id} disabled={sending} onSend={sendMedia} onError={setChatError} />
          <input
            value={newMessage}
            onChange={e => handleTyping(e.target.value)}
            onBlur={stopTyping}
            placeholder={`Message ${receiver?.full_name || 'your match'}...`}
            disabled={sending}
            autoFocus
          />
          {editingId && <button type="button" onClick={cancelEdit}>Cancel</button>}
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
