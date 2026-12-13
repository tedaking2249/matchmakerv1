import React, { useEffect, useRef, useState } from 'react';
import Navbar from '../../components/common/Navbar';
import AdminSidebar from '../../components/common/AdminSidebar';
import dash from '../admin/AdminDashboard.module.css';
import api from '../../api/axios';
import MessageBody, { isMediaText } from '../../components/chat/MessageBody';
import PlainMediaControls from '../../components/chat/PlainMediaControls';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import s from './RoomsPage.module.css';

const message = (err) => err.response?.data?.error || 'Something went wrong.';

export default function NewsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const [news, setNews] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ title: '', event_date: '', body: '' });
  const [error, setError] = useState('');
  const end = useRef(null);

  const fail = (e) => setError(message(e));
  const loadNews = () => api.get('/news/announcements').then(r => setNews(r.data)).catch(fail);
  const loadUsers = () => isAdmin && api.get('/news/users', { params: { search } }).then(r => setUsers(r.data)).catch(fail);
  const loadChat = () => api.get(`/news/messages/${chat.user_id}`).then(r => setMessages(r.data)).catch(fail);

  useEffect(() => { loadNews(); }, []);
  const location = useLocation();
  useEffect(() => {
    if (!isAdmin && user?.id && new URLSearchParams(location.search).get('chat') === 'admin') {
      setChat({ user_id: user.id, full_name: 'Admin' });
    }
  }, [isAdmin, user?.id, location.search]);
  useEffect(() => { loadUsers(); }, [search, chat]);
  useEffect(() => {
    if (!chat) return undefined;
    setMessages([]);
    loadChat();
    const timer = setInterval(loadChat, 3000);
    return () => clearInterval(timer);
  }, [chat]);
  useEffect(() => { end.current?.scrollIntoView(); }, [messages.length]);

  const announce = async (e) => {
    e.preventDefault();
    if (!window.confirm('Send this announcement to every user?')) return;
    setError('');
    try {
      await api.post('/news/announcements', form);
      setForm({ title: '', event_date: '', body: '' });
      loadNews();
    } catch (err) { fail(err); }
  };

  const remove = (id) => window.confirm('Delete this announcement?') && api.delete(`/news/announcements/${id}`).then(loadNews).catch(fail);

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (editingId) {
      try {
        await api.put('/news/messages/' + chat.user_id + '/' + editingId, { text });
        setEditingId(null);
        setText('');
        loadChat();
      } catch (err) { fail(err); }
      return;
    }
    try {
      await api.post(`/news/messages/${chat.user_id}`, { text });
      setText('');
      loadChat();
    } catch (err) { fail(err); }
  };

  const startEdit = (m) => { setEditingId(m.message_id); setText(m.message_text); };
  const cancelEdit = () => { setEditingId(null); setText(''); };
  const sendMedia = async (t) => {
    try {
      await api.post('/news/messages/' + chat.user_id, { text: t });
      loadChat();
    } catch (err) { fail(err); }
  };

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const content = (
    <div className={s.container}>
      <h1>Announcements</h1>
      {error && <p className={s.error}>{error}</p>}

      {isAdmin ? (
        <form className={s.create} onSubmit={announce}>
          <input required maxLength={100} placeholder="Event title" value={form.title} onChange={set('title')} />
          <input type="date" aria-label="Event date" value={form.event_date} onChange={set('event_date')} />
          <input required maxLength={1000} placeholder="Details" value={form.body} onChange={set('body')} />
          <button type="submit">Announce</button>
        </form>
      ) : (
        <p><button type="button" className={s.primary} onClick={() => setChat({ user_id: user.id, full_name: 'Admin' })}>Chat with Admin</button></p>
      )}

      {news.length === 0 && <p>No announcements yet.</p>}
      <div className={s.grid}>
        {news.map(n => (
          <div key={n.announcement_id} className={s.card}>
            <h3>{n.title}</h3>
            {n.event_date && <small>Event date: {n.event_date}</small>}
            <p>{n.body}</p>
            {isAdmin && <button type="button" className={s.danger} onClick={() => remove(n.announcement_id)}>Delete</button>}
          </div>
        ))}
      </div>

      {isAdmin && (
        <>
          <h2>Contact users</h2>
          <input placeholder="Search by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className={s.grid} style={{ marginTop: 12 }}>
            {users.map(u => (
              <div key={u.user_id} className={s.card}>
                <h3>{u.full_name}</h3>
                <small>{u.email}</small>
                <div className={s.buttons}>
                  <button type="button" className={u.unread > 0 ? s.primary : ''} onClick={() => setChat(u)}>
                    {u.unread > 0 ? `${u.unread} new - Reply` : 'Message'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {chat && (
        <div className={s.chat}>
          <header>
            <button type="button" onClick={() => setChat(null)}>Back</button>
            <strong>{chat.full_name}</strong>
          </header>
          <div className={s.messages}>
            {messages.map(m => (
              <div key={m.message_id} className={`${s.bubble} ${m.mine ? s.mine : ''}`}><p><MessageBody text={m.message_text} edited={Boolean(m.edited_at)} /></p>
                {m.mine && !isMediaText(m.message_text) && <button type="button" onClick={() => startEdit(m)}>Edit</button>}</div>
            ))}
            <div ref={end} />
          </div>
          <form onSubmit={send}>
            <PlainMediaControls onSend={sendMedia} onError={setError} disabled={Boolean(editingId)} />
            <input maxLength={1000} placeholder="Message..." value={text} onChange={(e) => setText(e.target.value)} />
            {editingId && <button type="button" onClick={cancelEdit}>Cancel</button>}
            <button type="submit">{editingId ? 'Save' : 'Send'}</button>
          </form>
        </div>
      )}
    </div>
  );

  return isAdmin
    ? <div className={dash.adminWrapper}><AdminSidebar /><main className={dash.mainContent}>{content}</main></div>
    : <div className={s.page}><Navbar />{content}</div>;
}
