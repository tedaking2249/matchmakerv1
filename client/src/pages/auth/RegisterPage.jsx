import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../api/axios';
import styles from './AuthPages.module.css';

const UNIVERSITIES = [
  'Addis Ababa University', 'Jimma University', 'Hawassa University',
  'Bahir Dar University', 'Mekelle University', 'Gondar University',
  'Adama Science and Technology University', 'Black Lion Hospital University',
  'Dire Dawa University', 'Other',
];

const BATCH_YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduate'];

const validatePassword = (pwd) => {
  const checks = {
    length:    pwd.length >= 8,
    uppercase: /[A-Z]/.test(pwd),
    lowercase: /[a-z]/.test(pwd),
    number:    /[0-9]/.test(pwd),
    special:   /[^A-Za-z0-9]/.test(pwd),
  };
  const score = Object.values(checks).filter(Boolean).length;
  return { checks, score };
};

const RegisterPage = () => {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({ bio: '', interests: '',
    full_name: '', email: '', password: '', gender: '',
    university: '', age: '', batch_year: '',
  });
  const [profileFile, setProfileFile] = useState(null);
  const [preview,     setPreview]     = useState(null);
  const [error,       setError]       = useState('');
  const [loading,     setLoading]     = useState(false);
  const [showPwd,     setShowPwd]     = useState(false);
  const [dragOver,    setDragOver]    = useState(false);
  // FIX: show success/pending message after registration
  const [successMsg,  setSuccessMsg]  = useState('');
  // Email verification (OTP)
  const [otp,         setOtp]         = useState('');
  const [verifyToken, setVerifyToken] = useState('');
  const [otpInfo,     setOtpInfo]     = useState('');
  const [cooldown,    setCooldown]    = useState(0);

  // Count down the "Resend code" timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const navigate = useNavigate();
  const { checks, score } = validatePassword(formData.password);

  const strengthLabel = ['', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'][score] || '';
  const strengthColor = ['', '#e17055', '#fdcb6e', '#0984e3', '#00b894', '#00b894'][score] || '';

  const set = (field) => (e) => {
    setFormData(prev => ({ ...prev, [field]: e.target.value }));
    if (field === 'email') setVerifyToken(''); // a new email must be verified again
    setError('');
  };

  // Step 1 → send the 6-digit code to the email
  const sendCode = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/send-otp', { email: formData.email });
      setOtpInfo(data.message);
      setOtp('');
      setCooldown(60);
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not send the code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Step 2 → check the code
  const verifyCode = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/verify-otp', { email: formData.email, code: otp });
      setVerifyToken(data.verification_token);
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not verify the code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleStepSubmit = (e) => {
    e.preventDefault();
    if (step === 1) {
      if (verifyToken) setStep(3);   // already verified this email
      else sendCode();
    } else if (step === 2) {
      verifyCode();
    } else {
      handleSubmit(e);
    }
  };

  const handleFile = (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setError('Image must be under 5MB.'); return; }
    setProfileFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(formData).forEach(([k, v]) => fd.append(k, v));
      fd.append('verification_token', verifyToken);
      if (profileFile) fd.append('profile_picture', profileFile);

      const res = await api.post('/auth/register', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      // FIX: Show pending approval message, do NOT auto-login
      setSuccessMsg(res.data.message || 'Your account is ready. You can log in now.');
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed. Please try again.';
      setError(msg);
      // Verification expired → go back and get a new code
      if (msg.toLowerCase().includes('verify your email')) { setVerifyToken(''); setStep(1); }
    } finally {
      setLoading(false);
    }
  };

  // Show success screen after submission
  if (successMsg) {
    return (
      <div className={styles.authContainer}>
        <div className={styles.authCard} style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '16px' }}>🎉</div>
          <h2 style={{ color: '#6a5acd', marginBottom: '10px' }}>Account Created!</h2>
          <p style={{ color: '#555', lineHeight: 1.6, marginBottom: '28px' }}>{successMsg}</p>
          <button
            className={styles.primaryBtn}
            onClick={() => navigate('/login')}
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.authContainer}>
      <form
        className={styles.authCard}
        onSubmit={handleStepSubmit}
        encType="multipart/form-data"
      >
        <div className={styles.headerArea}>
          <h2>{['', 'Create Account 💜', 'Verify Your Email 📧', 'Your Details ✨'][step]}</h2>
          <p className={styles.subtitle}>
            {['', 'Step 1 of 3 — Account info', 'Step 2 of 3 — Email verification', 'Step 3 of 3 — Profile details'][step]}
          </p>
          <div className={styles.progressBar}>
            <div className={`${styles.progressSegment} ${step >= 1 ? styles.active : ''}`} />
            <div className={`${styles.progressSegment} ${step >= 2 ? styles.active : ''}`} />
            <div className={`${styles.progressSegment} ${step >= 3 ? styles.active : ''}`} />
          </div>
        </div>

        {error && <div className={styles.errorMsg}>{error}</div>}

        {/* ── Step 1 ── */}
        {step === 1 && (
          <>
            <div className={styles.inputGroup}>
              <label>Full Name</label>
              <input type="text" placeholder="Your full name" required
                value={formData.full_name} onChange={set('full_name')} />
            </div>
            <div className={styles.inputGroup}>
              <label>Email</label>
              <input type="email" placeholder="you@example.com" required autoComplete="email"
                value={formData.email} onChange={set('email')} />
            </div>
            <div className={styles.inputGroup}>
              <label>Gender</label>
              <select required value={formData.gender} onChange={set('gender')}>
                <option value="">Select gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            <div className={styles.inputGroup}>
              <label>Password</label>
              <div className={styles.passwordWrapper}>
                <input type={showPwd ? 'text' : 'password'} placeholder="••••••••" required
                  value={formData.password} onChange={set('password')} />
                <button type="button" className={styles.passwordToggle}
                  onClick={() => setShowPwd(p => !p)} aria-label="Toggle password">
                  {showPwd ? '🙈' : '👁️'}
                </button>
              </div>
              {formData.password && (
                <>
                  <div className={styles.strengthMeter}>
                    {[1,2,3,4,5].map(i => (
                      <div key={i} className={`${styles.strengthBar} ${i <= score ? '' : ''}`}
                        style={{ background: i <= score ? strengthColor : '#eee' }} />
                    ))}
                  </div>
                  <div className={styles.strengthLabel} style={{ color: strengthColor }}>{strengthLabel}</div>
                  <ul className={styles.requirementsList}>
                    {[
                      ['length',    '8+ characters'],
                      ['uppercase', 'Uppercase letter'],
                      ['lowercase', 'Lowercase letter'],
                      ['number',    'Number'],
                      ['special',   'Special character'],
                    ].map(([key, label]) => (
                      <li key={key} className={checks[key] ? styles.met : ''}>
                        {checks[key] ? '✓' : '○'} {label}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <button type="submit" className={styles.primaryBtn}
              disabled={loading || !formData.full_name || !formData.email || !formData.gender || score < 5}>
              {loading ? 'Sending code…' : verifyToken ? 'Continue →' : 'Send Verification Code →'}
            </button>
          </>
        )}

        {/* ── Step 2: enter the emailed code ── */}
        {step === 2 && (
          <>
            <p style={{ color: '#555', lineHeight: 1.6, textAlign: 'center', marginBottom: '18px' }}>
              {otpInfo || `We sent a 6-digit code to ${formData.email}.`}<br />
              <span style={{ color: '#888', fontSize: '0.85rem' }}>
                It expires in 10 minutes. Check your spam folder if you don't see it.
              </span>
            </p>
            <div className={styles.inputGroup}>
              <label>Verification code</label>
              <input
                type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                placeholder="••••••" required autoFocus
                style={{ letterSpacing: '10px', textAlign: 'center', fontSize: '1.4rem', fontWeight: 700 }}
                value={otp}
                onChange={e => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
              />
            </div>
            <button type="submit" className={styles.primaryBtn} disabled={loading || otp.length !== 6}>
              {loading ? 'Verifying…' : 'Verify Email ✓'}
            </button>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '14px', fontSize: '0.88rem' }}>
              <button type="button" className={styles.switchLink}
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, marginLeft: 0 }}
                onClick={() => { setStep(1); setError(''); }}>
                ← Change email
              </button>
              <button type="button" className={styles.switchLink}
                style={{ background: 'none', border: 'none', padding: 0, cursor: cooldown ? 'default' : 'pointer', opacity: cooldown ? 0.5 : 1 }}
                disabled={cooldown > 0 || loading}
                onClick={sendCode}>
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
              </button>
            </div>
          </>
        )}

        {/* ── Step 3 ── */}
        {step === 3 && (
          <>
            <div className={styles.twoCol}>
              <div className={styles.inputGroup}>
                <label>Age</label>
                <input type="number" min="17" max="35" placeholder="20" required
                  value={formData.age} onChange={set('age')} />
              </div>
              <div className={styles.inputGroup}>
                <label>Year</label>
                <select required value={formData.batch_year} onChange={set('batch_year')}>
                  <option value="">Select year</option>
                  {BATCH_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
              </div>
            </div>
            <div className={styles.inputGroup}>
              <label>University</label>
              <select required value={formData.university} onChange={set('university')}>
                <option value="">Select university</option>
                {UNIVERSITIES.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>

            <div className={styles.inputGroup}>
              <label>About you</label>
              <input type="text" maxLength={150} placeholder="A short line about yourself"
                value={formData.bio} onChange={set('bio')} />
            </div>
            <div className={styles.inputGroup}>
              <label>Interests (separate with commas)</label>
              <input type="text" maxLength={300} placeholder="Music, Football, Reading"
                value={formData.interests} onChange={set('interests')} />
            </div>

            {/* Profile photo upload */}
            <div className={styles.inputGroup}>
              <label>Profile Photo (optional)</label>
              <div
                className={`${styles.uploadArea} ${dragOver ? styles.dragOver : ''}`}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
                onClick={() => document.getElementById('reg_photo')?.click()}
              >
                {preview ? (
                  <div className={styles.previewWrapper}>
                    <img src={preview} alt="preview" className={styles.previewAvatar} />
                    <button type="button" className={styles.changePhotoBtn}
                      onClick={e => { e.stopPropagation(); setProfileFile(null); setPreview(null); }}>
                      Remove
                    </button>
                  </div>
                ) : (
                  <>
                    <span className={styles.uploadIcon}>📷</span>
                    <p className={styles.uploadText}><strong>Click or drag</strong> to upload a photo</p>
                    <p className={styles.uploadHint}>JPG, PNG, WEBP — max 5MB</p>
                  </>
                )}
              </div>
              <input id="reg_photo" type="file" accept="image/*" style={{ display: 'none' }}
                onChange={e => handleFile(e.target.files[0])} />
            </div>

            <div className={styles.btnRow}>
              <button type="button" className={styles.backBtn} onClick={() => setStep(1)}>← Back</button>
              <button type="submit" className={styles.primaryBtn} disabled={loading}
                style={{ flex: 2 }}>
                {loading ? 'Creating Account…' : 'Create Account 🎉'}
              </button>
            </div>
          </>
        )}

        <p className={styles.switchText}>
          Already have an account?{' '}
          <Link to="/login" className={styles.switchLink}>Sign In</Link>
        </p>
      </form>
    </div>
  );
};

export default RegisterPage;
