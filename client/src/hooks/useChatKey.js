import { useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import { createKeys, unlockPrivateKey, chatKey } from '../utils/e2ee';

// Remembers the unlocked (non-exportable) private key in this browser
const store = (mode, run) => new Promise((resolve, reject) => {
  const open = indexedDB.open('chat-keys', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('keys');
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const request = run(open.result.transaction('keys', mode).objectStore('keys'));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  };
});

export default function useChatKey(userId, otherId, matchId) {
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  const connect = useCallback(async (myKey) => {
    try {
      const theirs = (await api.get(`/keys/${otherId}`)).data;
      return { status: 'ready', matchId, key: await chatKey(myKey, theirs.public_key, matchId) };
    } catch (err) {
      return { status: err.response?.status === 404 ? 'waiting' : 'error' };
    }
  }, [otherId, matchId]);

  useEffect(() => {
    if (!userId || !matchId) return;
    let active = true;
    const load = async () => {
      setState({ status: 'loading' });
      const saved = await store('readonly', (s) => s.get(userId)).catch(() => null);
      if (saved) return connect(saved);
      try {
        const record = (await api.get('/keys/me')).data;
        return { status: 'unlock', record };
      } catch (err) {
        return { status: err.response?.status === 404 ? 'setup' : 'error' };
      }
    };
    load().then((next) => { if (active && next) setState(next); });
    return () => { active = false; };
  }, [userId, matchId, connect, attempt]);

  // Throws if the passphrase is wrong
  const unlock = async (passphrase) => {
    let record = state.record;
    if (!record) {
      record = await createKeys(passphrase);
      await api.post('/keys/me', record);
    }
    const myKey = await unlockPrivateKey(passphrase, record);
    await store('readwrite', (s) => s.put(myKey, userId)).catch(() => {});
    setState(await connect(myKey));
  };

  return {
    status: state.status,
    key: state.matchId === matchId ? state.key : undefined,
    unlock,
    retry: () => setAttempt((n) => n + 1),
  };
}