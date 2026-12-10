import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate }                                       from 'react-router-dom';
import api                                                   from '../../api/axios';
import Navbar                                                from '../../components/common/Navbar';
import styles                                                from './ProfileEdit.module.css';

/* ── File constraints ── */
const MAX_FILE_SIZE_MB = 5;
const ALLOWED_TYPES    = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const ProfileEdit = () => {
  const [formData, setFormData] = useState({ bio: '', university: '', profile_picture: '' });
  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [message,  setMessage]  = useState({ text: '', type: '' }); // type: 'success' | 'error'

  // NEW: image file state
  const [imageFile,    setImageFile]    = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [dragOver,     setDragOver]     = useState(false);
  const [uploadError,  setUploadError]  = useState('');

  const fileRef  = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get('/users/profile');
        setFormData({
          bio:             res.data.bio             || '',
          university:      res.data.university      || '',
          profile_picture: res.data.profile_picture || '',
        });
        // Show existing profile picture as initial preview
        if (res.data.profile_picture) setImagePreview(res.data.profile_picture);
      } catch {
        console.error('Failed to load profile data.');
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  /* ── File processing ── */
  const processFile = useCallback((file) => {
    setUploadError('');
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setUploadError('Only JPG, PNG, WebP, or GIF images are allowed.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      setUploadError(`Image must be under ${MAX_FILE_SIZE_MB}MB.`);
      return;
    }

    setImageFile(file);
    // Revoke old preview URL to avoid memory leaks
    if (imagePreview && !imagePreview.startsWith('http')) URL.revokeObjectURL(imagePreview);
    setImagePreview(URL.createObjectURL(file));
  }, [imagePreview]);

  const handleFileChange = (e)  => processFile(e.target.files[0]);
  const handleDrop       = (e)  => { e.preventDefault(); setDragOver(false); processFile(e.dataTransfer.files[0]); };
  const handleDragOver   = (e)  => { e.preventDefault(); setDragOver(true); };
  const handleDragLeave  = ()   => setDragOver(false);

  const clearImage = () => {
    if (imagePreview && !imagePreview.startsWith('http')) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(formData.profile_picture); // revert to saved picture
    if (fileRef.current) fileRef.current.value = '';
  };

  /* ── Submit ── */
  const handleUpdate = async (e) => {
    e.preventDefault();
    setMessage({ text: '', type: '' });
    setSaving(true);

    try {
      // CHANGE: use FormData so we can send a file binary along with text fields
      const payload = new FormData();
      payload.append('bio',        formData.bio);
      payload.append('university', formData.university);
      if (imageFile) {
        payload.append('profile_picture', imageFile);
      }

      await api.put('/users/profile/update', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      // Keep localStorage in sync
      const localUser = JSON.parse(localStorage.getItem('user') || '{}');
      const { data: saved } = await api.get('/users/profile'); localStorage.setItem('user', JSON.stringify({ ...localUser, ...formData, profile_picture: saved.profile_picture })); navigate('/profile');

      setMessage({ text: 'Profile updated successfully! ✨', type: 'success' });
      setImageFile(null); // File has been saved; clear pending state
    } catch {
      setMessage({ text: 'Failed to update profile. Please try again.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className={styles.loader}>Loading...</div>;

  return (
    <div className={styles.pageWrapper}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.editCard}>
          <h1>Edit Your Mystery Profile 👤</h1>
          <p className={styles.subtitle}>Your name stays hidden until a match!</p>

          {message.text && (
            <div className={message.type === 'success' ? styles.alertSuccess : styles.alertError}>
              {message.text}
            </div>
          )}

          <form onSubmit={handleUpdate} className={styles.form}>

            {/* CHANGE: profile photo — file upload with drag-and-drop */}
            <div className={styles.inputGroup}>
              <label>Profile Photo</label>

              {uploadError && (
                <p className={styles.uploadError}>{uploadError}</p>
              )}

              {imagePreview ? (
                /* Preview state */
                <div className={styles.previewWrapper}>
                  <img src={imagePreview} alt="Profile preview" className={styles.previewAvatar} />
                  <div className={styles.previewActions}>
                    <button
                      type="button"
                      className={styles.changePhotoBtn}
                      onClick={() => fileRef.current?.click()}
                    >
                      📷 Change Photo
                    </button>
                    {imageFile && (
                      <button type="button" className={styles.removePhotoBtn} onClick={clearImage}>
                        ✕ Cancel
                      </button>
                    )}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                </div>
              ) : (
                /* Upload area state */
                <div
                  className={`${styles.uploadArea} ${dragOver ? styles.dragOver : ''}`}
                  onClick={() => fileRef.current?.click()}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => e.key === 'Enter' && fileRef.current?.click()}
                >
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                  <span className={styles.uploadIcon}>📷</span>
                  <p className={styles.uploadText}>
                    <strong>Click to upload</strong> or drag & drop
                  </p>
                  <p className={styles.uploadHint}>JPG, PNG, WebP · Max {MAX_FILE_SIZE_MB}MB</p>
                </div>
              )}
            </div>

            <div className={styles.inputGroup}>
              <label>Bio <span className={styles.charCount}>({formData.bio.length}/150)</span></label>
              <textarea
                placeholder="Write a catchy bio... (Max 150 chars)"
                maxLength="150"
                value={formData.bio}
                onChange={e => setFormData({ ...formData, bio: e.target.value })}
              />
            </div>

            <div className={styles.inputGroup}>
              <label>University</label>
              <input
                type="text"
                value={formData.university}
                onChange={e => setFormData({ ...formData, university: e.target.value })}
              />
            </div>

            <button type="submit" className={styles.saveBtn} disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </form>

          <div className={styles.footerLinks}>
            <button
              className={styles.secondaryBtn}
              onClick={() => navigate('/interests')}
            >
              Update My Interests 🎯
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileEdit;

