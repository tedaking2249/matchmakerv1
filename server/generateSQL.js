/**
 * Run this on your machine:
 *   cd server
 *   npm install
 *   node generateSQL.js
 *
 * It will create a file called  ready_to_import.sql
 * Import THAT file into phpMyAdmin — passwords will work immediately.
 */
const bcrypt = require('bcryptjs');
const fs     = require('fs');
const path   = require('path');

async function main() {
  console.log('Generating hashes...');
  const adminHash = await bcrypt.hash('Admin@1234', 10);
  const userHash  = await bcrypt.hash('Test@1234',  10);

  // Verify before writing
  const adminOk = await bcrypt.compare('Admin@1234', adminHash);
  const userOk  = await bcrypt.compare('Test@1234',  userHash);
  if (!adminOk || !userOk) {
    console.error('Hash verification failed!');
    process.exit(1);
  }
  console.log('Hashes verified OK');

  const sql = `-- ============================================================
-- UniMatch — Ready To Import (passwords pre-hashed)
-- Import this file directly into phpMyAdmin
-- NO need to run createAdmin.js after this
-- ============================================================

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS reports;
DROP TABLE IF EXISTS matches;
DROP TABLE IF EXISTS interactions;
DROP TABLE IF EXISTS user_interests;
DROP TABLE IF EXISTS interests;
DROP TABLE IF EXISTS profiles;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
    user_id        INT AUTO_INCREMENT PRIMARY KEY,
    full_name      VARCHAR(255) NOT NULL,
    email          VARCHAR(255) UNIQUE NOT NULL,
    password_hash  VARCHAR(255) NOT NULL,
    role           ENUM('User', 'Admin') DEFAULT 'User',
    gender         ENUM('Male', 'Female') NOT NULL,
    status         ENUM('Active', 'Frozen', 'Suspended', 'Banned') DEFAULT 'Active',
    is_verified    BOOLEAN DEFAULT FALSE,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE profiles (
    profile_id      INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL,
    age             INT NOT NULL DEFAULT 18,
    major           VARCHAR(150) DEFAULT 'New Student',
    bio             TEXT,
    profile_picture VARCHAR(255),
    university      VARCHAR(255),
    batch_year      VARCHAR(20) DEFAULT '1st Year',
    interests       TEXT,
    is_online       BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE interests (
    interest_id   INT AUTO_INCREMENT PRIMARY KEY,
    interest_name VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE user_interests (
    user_id     INT NOT NULL,
    interest_id INT NOT NULL,
    PRIMARY KEY (user_id, interest_id),
    FOREIGN KEY (user_id)     REFERENCES users(user_id)         ON DELETE CASCADE,
    FOREIGN KEY (interest_id) REFERENCES interests(interest_id) ON DELETE CASCADE
);

CREATE TABLE interactions (
    interaction_id INT AUTO_INCREMENT PRIMARY KEY,
    sender_id      INT NOT NULL,
    receiver_id    INT NOT NULL,
    action_type    ENUM('Like', 'Skip') NOT NULL,
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (sender_id, receiver_id),
    FOREIGN KEY (sender_id)   REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (receiver_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE matches (
    match_id                 INT AUTO_INCREMENT PRIMARY KEY,
    user_one_id              INT NOT NULL,
    user_two_id              INT NOT NULL,
    compatibility_percentage INT DEFAULT 0,
    created_at               TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_one_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (user_two_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE messages (
    message_id   INT AUTO_INCREMENT PRIMARY KEY,
    match_id     INT NOT NULL,
    sender_id    INT NOT NULL,
    message_text TEXT NOT NULL,
    is_read      BOOLEAN DEFAULT FALSE,
    sent_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (match_id)  REFERENCES matches(match_id) ON DELETE CASCADE,
    FOREIGN KEY (sender_id) REFERENCES users(user_id)    ON DELETE CASCADE
);

CREATE TABLE reports (
    report_id   INT AUTO_INCREMENT PRIMARY KEY,
    reporter_id INT NOT NULL,
    reported_id INT NOT NULL,
    reason_type ENUM('Harassment','Offensive Messages','Fake Profile','Inappropriate Behavior') NOT NULL,
    description TEXT,
    status      ENUM('Pending', 'Resolved') DEFAULT 'Pending',
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (reporter_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (reported_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE notifications (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id         INT NOT NULL,
    type            ENUM('Match', 'Message', 'System') NOT NULL,
    content         TEXT NOT NULL,
    is_read         TINYINT(1) DEFAULT 0,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE INDEX idx_interactions_sender   ON interactions (sender_id);
CREATE INDEX idx_interactions_receiver ON interactions (receiver_id);
CREATE INDEX idx_matches_user_one      ON matches (user_one_id);
CREATE INDEX idx_matches_user_two      ON matches (user_two_id);
CREATE INDEX idx_messages_match        ON messages (match_id, sent_at);
CREATE INDEX idx_notifications_user    ON notifications (user_id, is_read);

-- ── USERS WITH REAL BCRYPT HASHES ──────────────────────────

INSERT INTO users (full_name, email, password_hash, role, gender, status, is_verified) VALUES
('UniMatch Admin', 'tewodrosh92@gmail.com', '${adminHash}', 'Admin', 'Male', 'Active', 1);
INSERT INTO profiles (user_id, age, major, bio, profile_picture, university) VALUES
(LAST_INSERT_ID(), 25, 'Administration', 'UniMatch Platform Administrator',
'https://ui-avatars.com/api/?name=Admin&background=a349a4&color=fff&size=150', 'UniMatch HQ');

INSERT INTO users (full_name, email, password_hash, role, gender, status, is_verified) VALUES
('Alex Johnson', 'alex@university.edu', '${userHash}', 'User', 'Male', 'Active', 1);
INSERT INTO profiles (user_id, age, major, bio, profile_picture, university, batch_year, interests) VALUES
(LAST_INSERT_ID(), 21, 'Computer Science', 'Passionate about coding and football.',
'https://ui-avatars.com/api/?name=Alex+Johnson&background=4A90D9&color=fff&size=150',
'Addis Ababa University', '3rd Year', '💻 Coding,⚽ Football,🎮 Gaming,🍿 Movies');

INSERT INTO users (full_name, email, password_hash, role, gender, status, is_verified) VALUES
('Daniel Tesfaye', 'daniel@university.edu', '${userHash}', 'User', 'Male', 'Active', 1);
INSERT INTO profiles (user_id, age, major, bio, profile_picture, university, batch_year, interests) VALUES
(LAST_INSERT_ID(), 22, 'Electrical Engineering', 'Chess lover, amateur photographer.',
'https://ui-avatars.com/api/?name=Daniel+Tesfaye&background=27AE60&color=fff&size=150',
'Jimma University', '4th Year', '♟️ Chess,📸 Photography,📚 Reading,🎵 Music');

INSERT INTO users (full_name, email, password_hash, role, gender, status, is_verified) VALUES
('Sara Haile', 'sara@university.edu', '${userHash}', 'User', 'Female', 'Active', 1);
INSERT INTO profiles (user_id, age, major, bio, profile_picture, university, batch_year, interests) VALUES
(LAST_INSERT_ID(), 20, 'Psychology', 'Art enthusiast and avid reader.',
'https://ui-avatars.com/api/?name=Sara+Haile&background=E91E8C&color=fff&size=150',
'Addis Ababa University', '2nd Year', '🎨 Art,📚 Reading,🍳 Cooking,✈️ Travel');

INSERT INTO users (full_name, email, password_hash, role, gender, status, is_verified) VALUES
('Meron Bekele', 'meron@university.edu', '${userHash}', 'User', 'Female', 'Active', 1);
INSERT INTO profiles (user_id, age, major, bio, profile_picture, university, batch_year, interests) VALUES
(LAST_INSERT_ID(), 21, 'Medicine', 'Gym enthusiast and music lover.',
'https://ui-avatars.com/api/?name=Meron+Bekele&background=9B59B6&color=fff&size=150',
'Black Lion Hospital University', '3rd Year', '🏋️ Gym,🎵 Music,🍿 Movies,💻 Coding');

-- ============================================================
-- Credentials:
--   Admin:  tewodrosh92@gmail.com  (password: set with server/setAdmin.js)
--   Users:  alex@university.edu   /  Test@1234
--           daniel@university.edu /  Test@1234
--           sara@university.edu   /  Test@1234
--           meron@university.edu  /  Test@1234
-- ============================================================
`;

  const outPath = path.join(__dirname, 'ready_to_import.sql');
  fs.writeFileSync(outPath, sql);
  console.log('');
  console.log('✅ File created: server/ready_to_import.sql');
  console.log('');
  console.log('👉 Import ready_to_import.sql into phpMyAdmin.');
  console.log('   Credentials:');
  console.log('   Admin → tewodrosh92@gmail.com  (password: set with server/setAdmin.js)');
  console.log('   Users → alex@university.edu /  Test@1234');
}

main().catch(e => { console.error(e); process.exit(1); });
