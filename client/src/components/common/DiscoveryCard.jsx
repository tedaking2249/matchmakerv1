import React, { useState, useMemo, useRef } from 'react';
import styles from './DiscoveryCard.module.css';
import MobileCard from '../../mobile/MobileCard';
import useIsMobile from '../../hooks/useIsMobile';

const parseInterests = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const DiscoveryCard = ({
  profile,
  myInterests = [],
  isDailySpark = false,
  swipeDirection = '',
  onSkip,
  onLike,
  onSuperLike,
  progressText,
}) => {
  const [photoIndex, setPhotoIndex]   = useState(0);
  const [bioExpanded, setBioExpanded] = useState(false);
  const [failedSrcs, setFailedSrcs]   = useState({});
  const touchRef = useRef({ x: 0, y: 0, swiped: false });

  const displayName =
    profile?.full_name?.trim() ||
    `Student #${String(profile?.user_id || '').slice(-4)}`;

  const fallbackAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
    displayName
  )}&background=a349a4&color=fff&size=400`;

  const photos = useMemo(() => {
    const rawList = Array.isArray(profile?.photos) ? profile.photos : [];
    const merged = [
      ...(profile?.profile_picture ? [profile.profile_picture] : []),
      ...rawList,
    ].filter((url) => typeof url === 'string' && url.trim().length > 0);

    const unique = Array.from(new Set(merged));
    return unique.length > 0 ? unique : [fallbackAvatar];
  }, [profile?.photos, profile?.profile_picture, fallbackAvatar]);

  const safeIndex = Math.min(photoIndex, photos.length - 1);
  const activeUrl = failedSrcs[photos[safeIndex]] ? fallbackAvatar : photos[safeIndex];

  const theirInterests = useMemo(
    () => parseInterests(profile?.interests),
    [profile?.interests]
  );

  const myInterestSet = useMemo(
    () => new Set(myInterests.map((item) => item.toLowerCase())),
    [myInterests]
  );

  const mutualInterests = theirInterests.filter((item) =>
    myInterestSet.has(item.toLowerCase())
  );

  const matchPct =
    theirInterests.length > 0 && mutualInterests.length > 0
      ? Math.round((mutualInterests.length / theirInterests.length) * 100)
      : 0;

  const rawBio = (profile?.bio || '').trim();
  const hasBio = Boolean(rawBio && rawBio !== 'Tell us about yourself...');
  const isLongBio = hasBio && rawBio.length > 110;

  const academicParts = [profile?.major, profile?.batch_year]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  const prevPhoto = (e) => {
    e?.stopPropagation();
    setPhotoIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  const nextPhoto = (e) => {
    e?.stopPropagation();
    setPhotoIndex((prev) => (prev + 1) % photos.length);
  };

  const handleTouchStart = (e) => {
    if (photos.length <= 1 || !e.touches[0]) return;
    touchRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      swiped: false,
    };
  };

  const handleTouchEnd = (e) => {
    if (photos.length <= 1 || !e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - touchRef.current.x;
    const dy = e.changedTouches[0].clientY - touchRef.current.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      touchRef.current.swiped = true;
      if (dx < 0) nextPhoto();
      else prevPhoto();
      setTimeout(() => {
        touchRef.current.swiped = false;
      }, 250);
    }
  };

  const swipeClass =
    swipeDirection === 'like'
      ? styles.swipeRight
      : swipeDirection === 'skip'
      ? styles.swipeLeft
      : '';

  return (
    <article
      className={`${styles.discoveryCard} ${isDailySpark ? styles.dailySpark : ''} ${swipeClass}`}
    >
      <div
        className={styles.imageSection}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <img
          src={activeUrl}
          alt={displayName}
          className={styles.profileImg}
          onError={() =>
            setFailedSrcs((prev) => ({ ...prev, [photos[safeIndex]]: true }))
          }
        />

        {/* Top story-style progress bars for multi-photo profiles */}
        {photos.length > 1 && (
          <>
            <div className={styles.photoBars} role="tablist" aria-label="Profile photos">
              {photos.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`Photo ${idx + 1} of ${photos.length}`}
                  className={`${styles.photoBar} ${idx === safeIndex ? styles.photoBarActive : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setPhotoIndex(idx);
                  }}
                />
              ))}
            </div>

            <button
              type="button"
              className={`${styles.tapZone} ${styles.tapLeft}`}
              aria-label="Previous photo"
              onClick={(e) => {
                if (touchRef.current.swiped) return;
                prevPhoto(e);
              }}
            >
              <span className={styles.navChevron} aria-hidden="true">‹</span>
            </button>
            <button
              type="button"
              className={`${styles.tapZone} ${styles.tapRight}`}
              aria-label="Next photo"
              onClick={(e) => {
                if (touchRef.current.swiped) return;
                nextPhoto(e);
              }}
            >
              <span className={styles.navChevron} aria-hidden="true">›</span>
            </button>
          </>
        )}

        {/* Top badges row (never overlaps) */}
        <div className={`${styles.badgeRow} ${photos.length > 1 ? styles.badgeRowWithBars : ''}`}>
          <div className={styles.leftBadges}>
            {isDailySpark && <span className={styles.sparkTag}>✨ Daily Spark</span>}
            {Boolean(profile?.is_online) && (
              <span className={styles.statusBadge}>
                <span className={styles.dot} /> Online
              </span>
            )}
            {Boolean(profile?.is_verified) && (
              <span className={styles.verifiedBadge}>✓ Verified</span>
            )}
          </div>
          <div className={styles.rightBadges}>
            {photos.length > 1 && (
              <span className={styles.photoCounter}>
                {safeIndex + 1}/{photos.length}
              </span>
            )}
            {matchPct > 0 && (
              <span className={styles.matchBadge}>{matchPct}% Match</span>
            )}
          </div>
        </div>

        {/* High-contrast bottom photo header */}
        <div className={styles.imageOverlay}>
          <h2 className={styles.nameHeading}>
            {displayName}
            {profile?.age ? `, ${profile.age}` : ''}
          </h2>
          {academicParts.length > 0 && (
            <p className={styles.metaLine}>🎓 {academicParts.join(' · ')}</p>
          )}
          <p className={styles.metaLine}>
            📍 {profile?.university?.trim() || 'University Student'}
          </p>
        </div>
      </div>

      {/* Scrollable details + sticky actions */}
      <div className={styles.infoSection}>
        <div className={styles.about}>
          <h3>About</h3>
          <p
            className={`${styles.bioText} ${!hasBio ? styles.mutedText : ''} ${
              isLongBio && !bioExpanded ? styles.bioClamped : ''
            }`}
          >
            {hasBio ? rawBio : 'No bio added yet.'}
          </p>
          {isLongBio && (
            <button
              type="button"
              className={styles.readMoreBtn}
              onClick={() => setBioExpanded((prev) => !prev)}
            >
              {bioExpanded ? 'Show less' : 'Read more'}
            </button>
          )}
        </div>

        <div className={styles.interestsBlock}>
          <h3>Interests</h3>
          {theirInterests.length === 0 ? (
            <span className={styles.emptyInterestPill}>No interests listed yet</span>
          ) : (
            <div className={styles.tagGrid}>
              {theirInterests.map((interest) => {
                const isMutual = myInterestSet.has(interest.toLowerCase());
                return (
                  <span
                    key={interest}
                    className={isMutual ? styles.mutualTag : styles.tag}
                  >
                    {interest}
                    {isMutual && ' 🔥'}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {mutualInterests.length > 0 && (
          <p className={styles.mutualNote}>
            💜 You share {mutualInterests.length} interest
            {mutualInterests.length > 1 ? 's' : ''}!
          </p>
        )}

        <div className={styles.actionRow}>
          <button
            type="button"
            className={styles.skipBtn}
            onClick={onSkip}
            title="Skip"
            aria-label="Skip profile"
          >
            ✕
          </button>
          <button
            type="button"
            className={styles.likeBtn}
            onClick={onLike}
            title="Like"
            aria-label="Like profile"
          >
            💜
          </button>
          <button
            type="button"
            className={styles.superLikeBtn}
            onClick={onSuperLike}
            title="Super Like"
            aria-label="Super like profile"
          >
            ⭐
          </button>
        </div>
        {progressText && <p className={styles.footerText}>{progressText}</p>}
      </div>
    </article>
  );
};

export default function ResponsiveCard(props) {
  return useIsMobile()
    ? <MobileCard key={props.profile?.user_id} {...props} />
    : <DiscoveryCard {...props} />;
}
