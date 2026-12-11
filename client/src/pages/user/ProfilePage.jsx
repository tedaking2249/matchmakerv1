import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import api from '../../api/axios';
import styles from './ProfilePage.module.css';
import MobileProfile from '../../mobile/MobileProfile';
import useIsMobile from '../../hooks/useIsMobile';
import PhotoViewer from '../../components/common/PhotoViewer';

const ProfilePage = () => {
  const [profile,  setProfile]  = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [settings, setSettings] = useState({
    emailNotifications: true,
    showOnlineStatus:   true,
    profileVisibility:  true,
  });
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [showPhotos, setShowPhotos] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get('/users/profile');
        setProfile(res.data);
      } catch (err) {
        console.error('Failed to fetch profile:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleToggle = (key) => {
    setSettings(prev => ({ ...prev, [key]: !prev[key] }));
  };

  if (loading) {
    return (
      <div className={styles.pageContainer}>
        <Navbar />
        <div className={styles.loading}>Loading your profile... 💜</div>
      </div>
    );
  }

  const interests = profile?.interests
    ? profile.interests.split(',').map(i => i.trim()).filter(Boolean)
    : [];

  const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    profile?.full_name || 'Student'
  )}&background=a349a4&color=fff&size=200`;

  const settingsList = [
    {
      key: 'emailNotifications',
      title: 'Email Notifications',
      desc: 'Receive email updates about matches and messages',
    },
    {
      key: 'showOnlineStatus',
      title: 'Show Online Status',
      desc: "Let others see when you're online",
    },
    {
      key: 'profileVisibility',
      title: 'Profile Visibility',
      desc: 'Control who can see your profile in discovery',
    },
  ];

  if (isMobile) {
    return <MobileProfile {...{ profile, setProfile, interests, settingsList, settings, handleToggle, navigate, showPhotos, setShowPhotos, fallbackAvatar }} />;
  }

  return (
    <div className={styles.pageContainer}>
      <Navbar />

      <div className={styles.headerSection}>
        <h1 className={styles.mainTitle}>My Profile</h1>
        <p className={styles.subTitle}>Manage your profile information and preferences</p>
      </div>

      <div className={styles.profileLayout}>

        {/* Left: Profile Card */}
        <aside className={styles.leftCol}>
          <div className={styles.profileCard}>
            <div className={styles.avatarWrapper}>
              <img
                src={profile?.profile_picture || fallbackAvatar}
                alt="Profile"
                className={styles.mainAvatar}
                onClick={() => setShowPhotos(true)}
                onError={(e) => { e.target.src = fallbackAvatar; }}
              />
            </div>
            <h2 className={styles.cardName}>
              {profile?.full_name}{profile?.age ? `, ${profile.age}` : ''}
            </h2>
            <div className={styles.cardMeta}>
              {profile?.major      && <p><span>🎓</span> {profile.major}</p>}
              {profile?.university && <p><span>📍</span> {profile.university}</p>}
            </div>
            <button
              type="button"
              className={`${styles.editBtn} ${styles.photoBtn}`}
              onClick={() => setShowPhotos(true)}
            >
              My Photos (add or delete)
            </button>
            {showPhotos && (
              <PhotoViewer
                onClose={() => setShowPhotos(false)}
                onChange={(url) => setProfile(prev => ({ ...prev, profile_picture: url }))}
              />
            )}
            <button
              type="button"
              className={styles.editBtn}
              onClick={() => navigate('/profile/edit')}
            >
              <span className={styles.editIcon}>📝</span> Edit Profile
            </button>
          </div>
        </aside>

        {/* Right: Details */}
        <main className={styles.rightCol}>

          <section className={styles.contentCard}>
            <h3 className={styles.cardTitle}>About Me</h3>
            <p className={styles.bioText}>
              {profile?.bio || 'No bio provided yet. Tell the community about yourself!'}
            </p>
          </section>

          <section className={styles.contentCard}>
            <h3 className={styles.cardTitle}>Personal Information</h3>
            <div className={styles.infoGrid}>
              <div className={styles.gridBox}>
                <label>Full Name</label>
                <p>{profile?.full_name || '—'}</p>
              </div>
              <div className={styles.gridBox}>
                <label>Age</label>
                <p>{profile?.age || '—'}</p>
              </div>
              <div className={styles.gridBox}>
                <label>University</label>
                <p>{profile?.university || '—'}</p>
              </div>
              <div className={styles.gridBox}>
                <label>Major</label>
                <p>{profile?.major || '—'}</p>
              </div>
            </div>
          </section>

          <section className={styles.contentCard}>
            <div className={styles.cardTitleRow}>
              <h3 className={styles.cardTitle}>Interests</h3>
              <button
                type="button"
                className={styles.inlineEditBtn}
                onClick={() => navigate('/interests')}
              >
                Edit
              </button>
            </div>
            <div className={styles.tagList}>
              {interests.length > 0 ? (
                interests.map(interest => (
                  <span key={interest} className={styles.interestTag}>{interest}</span>
                ))
              ) : (
                <p className={styles.emptyText}>No interests added yet.</p>
              )}
            </div>
          </section>

          <section className={styles.contentCard}>
            <h3 className={styles.cardTitle}>Account Settings</h3>
            {settingsList.map(({ key, title, desc }) => (
              <div key={key} className={styles.settingRow}>
                <div className={styles.settingText}>
                  <h4>{title}</h4>
                  <p>{desc}</p>
                </div>
                <div
                  role="switch"
                  aria-checked={settings[key]}
                  tabIndex={0}
                  className={`${styles.toggleSlot} ${settings[key] ? styles.toggleOn : ''}`}
                  onClick={() => handleToggle(key)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleToggle(key);
                    }
                  }}
                >
                  <div className={styles.toggleBall} />
                </div>
              </div>
            ))}
          </section>

        </main>
      </div>
    </div>
  );
};

export default ProfilePage;
