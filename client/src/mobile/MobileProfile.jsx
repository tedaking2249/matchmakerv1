import React from 'react';
import Navbar from '../components/common/Navbar';
import PhotoViewer from '../components/common/PhotoViewer';
import s from './mobile.module.css';

export default function MobileProfile({ profile, setProfile, interests, settingsList, settings, handleToggle, navigate, showPhotos, setShowPhotos, fallbackAvatar }) {
  const rows = [['Full name', profile?.full_name], ['Age', profile?.age], ['University', profile?.university], ['Major', profile?.major]];
  return (
    <div className={s.page}>
      <Navbar />
      <main className={s.stack}>
        <header className={s.head}>
          <button type="button" className={s.avatar} onClick={() => setShowPhotos(true)} aria-label="Open my photos">
            <img src={profile?.profile_picture || fallbackAvatar} alt="" />
          </button>
          <h1>{profile?.full_name || 'My Profile'}</h1>
          <button type="button" className={s.primary} onClick={() => setShowPhotos(true)}>Add or view photos</button>
          <button type="button" className={s.secondary} onClick={() => navigate('/profile/edit')}>Edit profile</button>
        </header>

        <section className={s.box}>
          <h3>About Me</h3>
          <p>{profile?.bio || 'No bio yet.'}</p>
        </section>

        <section className={s.box}>
          <h3>Personal Information</h3>
          {rows.map(([label, value]) => (
            <div key={label} className={s.row}><span>{label}</span><b>{value || '-'}</b></div>
          ))}
        </section>

        <section className={s.box}>
          <h3>Interests</h3>
          <div className={s.tags}>
            {interests.length ? interests.map((t, i) => <span key={i}>{t}</span>) : <p>No interests yet.</p>}
          </div>
          <button type="button" className={s.secondary} onClick={() => navigate('/interests')}>Edit interests</button>
        </section>

        <section className={s.box}>
          <h3>Account Settings</h3>
          {settingsList.map(({ key, title, desc }) => (
            <label key={key} className={s.row}>
              <span><b>{title}</b><br />{desc}</span>
              <input type="checkbox" role="switch" checked={settings[key]} onChange={() => handleToggle(key)} />
            </label>
          ))}
        </section>
      </main>
      {showPhotos && (
        <PhotoViewer
          onClose={() => setShowPhotos(false)}
          onChange={(url) => setProfile(prev => ({ ...prev, profile_picture: url }))}
        />
      )}
    </div>
  );
}
