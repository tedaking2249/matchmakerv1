import React from 'react';
import { Link } from 'react-router-dom';
import styles from './LandingPage.module.css';

const LandingPage = () => {
  return (
    <div className={styles.container}>
      <nav className={styles.navbar}>
        <div className={styles.logo}>MatchMaker</div>
        <Link to="/login" className={styles.loginLink}>Login</Link>
      </nav>

      <main className={styles.heroSection}>
        <div className={styles.heroCard}>
          <h1 className={styles.title}>Find your university match</h1>
          <p className={styles.subtitle}>
            Connect with verified students at Hawassa University. 
            Discover study partners, friends, or soulmates within your campus.
          </p>
          
          <div className={styles.buttonGroup}>
            <Link to="/register" className={styles.primaryBtn}>Get Started</Link>
          </div>

          <div className={styles.features}>
            <div className={styles.featureItem}>
              <span className={styles.pinkText}>●</span> Verified Students
            </div>
            <div className={styles.featureItem}>
              <span className={styles.pinkText}>●</span> Major Matching
            </div>
            <div className={styles.featureItem}>
              <span className={styles.pinkText}>●</span> Private & Secure
            </div>
          </div>
        </div>
      </main>

      <footer className={styles.footer}>
        Already have an account? <Link to="/login" className={styles.pinkText}>Log In</Link>
      </footer>
    </div>
  );
};

export default LandingPage;