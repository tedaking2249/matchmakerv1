CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE IF NOT EXISTS users (
  user_id SERIAL PRIMARY KEY,
  full_name VARCHAR(255) NOT NULL,
  email CITEXT UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(30) DEFAULT 'User' CHECK (role IN ('User','Admin')),
  gender VARCHAR(30) NOT NULL CHECK (gender IN ('Male','Female')),
  status VARCHAR(30) DEFAULT 'Pending' CHECK (status IN ('Pending','Active','Frozen','Suspended','Banned')),
  is_verified SMALLINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS profiles (
  profile_id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  age INT NOT NULL DEFAULT 18,
  major VARCHAR(150) DEFAULT 'New Student',
  bio TEXT,
  profile_picture VARCHAR(255),
  university VARCHAR(255),
  batch_year VARCHAR(20) DEFAULT '1st Year',
  interests TEXT,
  is_online SMALLINT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS interests (
  interest_id SERIAL PRIMARY KEY,
  interest_name VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS user_interests (
  user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  interest_id INT NOT NULL REFERENCES interests ON DELETE CASCADE,
  PRIMARY KEY (user_id, interest_id)
);

CREATE TABLE IF NOT EXISTS interactions (
  interaction_id SERIAL PRIMARY KEY,
  sender_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  receiver_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  action_type VARCHAR(30) NOT NULL CHECK (action_type IN ('Like','Skip')),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (sender_id, receiver_id)
);

CREATE TABLE IF NOT EXISTS matches (
  match_id SERIAL PRIMARY KEY,
  user_one_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  user_two_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  compatibility_percentage INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS messages (
  message_id SERIAL PRIMARY KEY,
  match_id INT NOT NULL REFERENCES matches ON DELETE CASCADE,
  sender_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  message_text TEXT NOT NULL,
  is_read SMALLINT DEFAULT 0,
  sent_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reports (
  report_id SERIAL PRIMARY KEY,
  reporter_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  reported_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  reason_type VARCHAR(30) NOT NULL CHECK (reason_type IN ('Scam','Harassment','Offensive Messages','Fake Profile','Inappropriate Behavior')),
  description TEXT,
  status VARCHAR(30) DEFAULT 'Pending' CHECK (status IN ('Pending','Resolved')),
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  notification_id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users ON DELETE CASCADE,
  type VARCHAR(30) NOT NULL CHECK (type IN ('Match','Message','System')),
  content TEXT NOT NULL,
  is_read SMALLINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
