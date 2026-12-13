import React, { useEffect, useRef, useState } from 'react';
import Navbar from '../../components/common/Navbar';
import AdminSidebar from '../../components/common/AdminSidebar';
import dash from '../admin/AdminDashboard.module.css';
import api from '../../api/axios';
import MessageBody, { isMediaText } from '../../components/chat/MessageBody';
import PlainMediaControls from '../../components/chat/PlainMediaControls';
import { useAuth } from '../../hooks/useAuth';
import s from './RoomsPage.module.css';

const CATEGORIES = ['University', 'Community', 'Study', 'Hobby', 'Other'];
const message = (err) => err.response?.data?.error || 'Something went wrong.';

export default function RoomsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'Admin';
  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [filter, setFilter] = useState('All');
  const [form, setForm] = useState({ name: '', category: 'University', description: '' });
  const [error, setError] = useState('');
  const end = useRef(null);

  const loadRooms = () => api.get('/rooms').then(r => setRooms(r.data)).catch(e => setError(message(e)));
  const loadMessages = (id) => api.get(`/rooms/${id}/messages`).then(r => setMessages(r.data)).catch(e => setError(message(e)));

  useEffect(() => { loadRooms(); }, []);
  useEffect(() => {
    if (!room) return undefined;
    setMessages([]);
    loadMessages(room.room_id);
    const timer = setInterval(() => loadMessages(room.room_id), 3000);
    return () => clearInterval(timer);
  }, [room]);
  useEffect(() => { end.current?.scrollIntoView(); }, [messages.length]);

  const act = async (request, after, question) => {
    if (question && !window.confirm(question)) return;
    setError('');
    try { await request(); after(); } catch (e) { setError(message(e)); }
  };

  const create = (e) => {
    e.preventDefault();
    act(() => api.post('/rooms', form), () => { setForm({ ...form, name: '', description: '' }); loadRooms(); });
  };

  const send = (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (editingId) {
      act(() => api.put('/rooms/' + room.room_id + '/messages/' + editingId, { text }), () => { setEditingId(null); setText(''); loadMessages(room.room_id); });
      return;
    }
    act(() => api.post(`/rooms/${room.room_id}/messages`, { text }), () => { setText(''); loadMessages(room.room_id); });
  };

  const report = (m) => {
    const reason = window.prompt(`Why are you reporting ${m.full_name}?`);
    if (!reason) return;
    act(() => api.post('/users/report', { reported_id: m.sender_id, reason_type: 'Inappropriate Behavior', description: `Room "${room.name}": "${m.message_text}" - ${reason}` }),
      () => window.alert('Report sent.'));
  };

  const startEdit = (m) => { setEditingId(m.message_id); setText(m.message_text); };
  const cancelEdit = () => { setEditingId(null); setText(''); };
  const sendMedia = (t) => act(() => api.post('/rooms/' + room.room_id + '/messages', { text: t }), () => loadMessages(room.room_id));

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const shown = rooms.filter(r => filter === 'All' || r.category === filter);

  const content = (
    <div className={s.container}>
      <h1>Chat Rooms</h1>
      {error && <p className={s.error}>{error}</p>}

      <form className={s.create} onSubmit={create}>
        <input required minLength={3} maxLength={60} placeholder="New room name" value={form.name} onChange={set('name')} />
        <select value={form.category} onChange={set('category')}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
        <input maxLength={200} placeholder="Description (optional)" value={form.description} onChange={set('description')} />
        <button type="submit">Create room</button>
      </form>

      <div className={s.filters}>
        {['All', ...CATEGORIES].map(c => <button key={c} type="button" className={c === filter ? s.on : ''} onClick={() => setFilter(c)}>{c}</button>)}
      </div>

      {shown.length === 0 && <p>No rooms here yet. Create the first one.</p>}
      <div className={s.grid}>
        {shown.map(r => (
          <div key={r.room_id} className={s.card}>
            <small>{r.category}</small>
            <h3>{r.name}</h3>
            <p>{r.description}</p>
            <small>{r.messages} messages</small>
            <div className={s.buttons}>
              <button type="button" className={s.primary} onClick={() => setRoom(r)}>Open</button>
              {r.canManage && <button type="button" onClick={() => act(() => api.delete(`/rooms/${r.room_id}/messages`), loadRooms, `Delete all messages in "${r.name}"?`)}>Clear chat</button>}
              {r.canManage && <button type="button" className={s.danger} onClick={() => act(() => api.delete(`/rooms/${r.room_id}`), loadRooms, `Delete the room "${r.name}" and its chat?`)}>Delete room</button>}
            </div>
          </div>
        ))}
      </div>

      {room && (
        <div className={s.chat}>
          <header>
            <button type="button" onClick={() => { setRoom(null); setError(''); loadRooms(); }}>Back</button>
            <strong>{room.name}</strong>
          </header>
          <div className={s.messages}>
            {error && <p className={s.error}>{error}</p>}
            {messages.map(m => (
              <div key={m.message_id} className={`${s.bubble} ${m.mine ? s.mine : ''}`}>
                <small>{m.full_name}</small>
                <p><MessageBody text={m.message_text} edited={Boolean(m.edited_at)} /></p>
                {m.mine && !isMediaText(m.message_text) && <button type="button" onClick={() => startEdit(m)}>Edit</button>}
                {m.canDelete && <button type="button" onClick={() => act(() => api.delete(`/rooms/${room.room_id}/messages/${m.message_id}`), () => loadMessages(room.room_id), 'Delete this message?')}>Delete</button>}
                {!m.mine && !isAdmin && <button type="button" onClick={() => report(m)}>Report</button>}
              </div>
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
