import React, { useState } from 'react';

const box = { maxWidth: 360, margin: '60px auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center' };
const field = { padding: 10, borderRadius: 8, border: '1px solid #ccc', fontSize: '1rem' };

export default function ChatLock({ status, unlock, retry }) {
  const [passphrase, setPassphrase] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const setup = status === 'setup';

  if (status === 'loading') return <div style={box}>Opening encrypted chat...</div>;
  if (status === 'waiting' || status === 'error') {
    return (
      <div style={box}>
        <p>{status === 'waiting'
          ? 'Your match has not set up encrypted chat yet. You can message them once they open their chats.'
          : 'Could not open encrypted chat.'}</p>
        <button type="button" style={field} onClick={retry}>Try again</button>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    if (passphrase.length < 8) return setError('Use at least 8 characters.');
    if (setup && passphrase !== repeat) return setError('The passphrases do not match.');
    setBusy(true);
    setError('');
    try {
      await unlock(passphrase);
    } catch {
      setError(setup ? 'Could not set up encrypted chat. Please try again.' : 'Wrong passphrase.');
      setBusy(false);
    }
  };

  return (
    <form style={box} onSubmit={submit}>
      <h3>{setup ? 'Create a chat passphrase' : 'Enter your chat passphrase'}</h3>
      {setup && <p>It protects your messages. We cannot recover it, so write it down.</p>}
      <input type="password" style={field} placeholder="Chat passphrase" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoFocus />
      {setup && <input type="password" style={field} placeholder="Repeat passphrase" value={repeat} onChange={(e) => setRepeat(e.target.value)} />}
      {error && <p role="alert" style={{ color: 'crimson' }}>{error}</p>}
      <button type="submit" style={field} disabled={busy}>{busy ? 'Please wait...' : setup ? 'Create' : 'Unlock'}</button>
    </form>
  );
}