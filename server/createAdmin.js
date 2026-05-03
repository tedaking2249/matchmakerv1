/**
 * ═══════════════════════════════════════════════════════
 *  UniMatch — Fix All Credentials
 *  Run: node createAdmin.js
 * ═══════════════════════════════════════════════════════
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const db     = require('./config/db');

async function run() {
  try {
    console.log('\n🔐 Generating hashes...');
    const adminHash = await bcrypt.hash('Admin@1234', 10);
    const userHash  = await bcrypt.hash('Test@1234',  10);

    // ── STEP 1: Completely remove and recreate admin ─────
    // This guarantees no stale role/status values remain
    console.log('\n⚙️  Fixing admin account...');

    await db.execute("DELETE FROM users WHERE email = 'admin@unimatch.com'");

    const [adminResult] = await db.execute(
      `INSERT INTO users
         (full_name, email, password_hash, role, gender, status, is_verified)
       VALUES
         ('UniMatch Admin', 'admin@unimatch.com', ?, 'Admin', 'Male', 'Active', 1)`,
      [adminHash]
    );
    const adminId = adminResult.insertId;

    await db.execute(
      `INSERT INTO profiles (user_id, age, major, bio, profile_picture, university)
       VALUES (?, 25, 'Administration', 'UniMatch Platform Administrator',
       'https://ui-avatars.com/api/?name=Admin&background=a349a4&color=fff&size=150',
       'UniMatch HQ')`,
      [adminId]
    );

    // Verify immediately
    const [[adminCheck]] = await db.execute(
      "SELECT user_id, email, role, status FROM users WHERE email = 'admin@unimatch.com'"
    );
    console.log('✅ Admin created:', adminCheck);

    // ── STEP 2: Fix all student accounts ────────────────
    console.log('\n⚙️  Fixing student accounts...');

    const students = [
      { name: 'Alex Johnson',   email: 'alex@university.edu',   gender: 'Male',   major: 'Computer Science',       university: 'Addis Ababa University',        batch: '3rd Year', age: 21, bg: '4A90D9' },
      { name: 'Daniel Tesfaye', email: 'daniel@university.edu', gender: 'Male',   major: 'Electrical Engineering', university: 'Jimma University',               batch: '4th Year', age: 22, bg: '27AE60' },
      { name: 'Sara Haile',     email: 'sara@university.edu',   gender: 'Female', major: 'Psychology',             university: 'Addis Ababa University',        batch: '2nd Year', age: 20, bg: 'E91E8C' },
      { name: 'Meron Bekele',   email: 'meron@university.edu',  gender: 'Female', major: 'Medicine',               university: 'Black Lion Hospital University', batch: '3rd Year', age: 21, bg: '9B59B6' },
    ];

    for (const s of students) {
      await db.execute("DELETE FROM users WHERE email = ?", [s.email]);

      const [r] = await db.execute(
        `INSERT INTO users (full_name, email, password_hash, role, gender, status, is_verified)
         VALUES (?, ?, ?, 'User', ?, 'Active', 1)`,
        [s.name, s.email, userHash, s.gender]
      );
      await db.execute(
        `INSERT INTO profiles (user_id, age, major, profile_picture, university, batch_year)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          r.insertId, s.age, s.major,
          `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name)}&background=${s.bg}&color=fff&size=150`,
          s.university, s.batch,
        ]
      );
      console.log(`  ✅ ${s.email}  →  role: User, status: Active`);
    }

    // ── STEP 3: Print full DB state for verification ────
    console.log('\n📋 Current users in database:');
    const [allUsers] = await db.execute(
      "SELECT user_id, full_name, email, role, status FROM users ORDER BY role DESC, user_id ASC"
    );
    allUsers.forEach(u => {
      console.log(`  [${u.user_id}] ${u.email.padEnd(32)} role=${u.role.padEnd(6)}  status=${u.status}`);
    });

    console.log('\n🎉 DONE! Login credentials:');
    console.log('┌───────────────────────────────────────────────────────┐');
    console.log('│  ADMIN  →  admin@unimatch.com     /  Admin@1234       │');
    console.log('│  USER   →  alex@university.edu    /  Test@1234        │');
    console.log('│  USER   →  daniel@university.edu  /  Test@1234        │');
    console.log('│  USER   →  sara@university.edu    /  Test@1234        │');
    console.log('│  USER   →  meron@university.edu   /  Test@1234        │');
    console.log('└───────────────────────────────────────────────────────┘');
    console.log('\n🔍 Verify admin in browser: http://localhost:5000/debug/admin\n');

    process.exit(0);
  } catch (err) {
    console.error('\n❌ Error:', err.message);
    if (err.message.includes('ECONNREFUSED') || err.message.includes('connect'))
      console.error('   → Make sure XAMPP MySQL is running');
    if (err.message.includes('Unknown database'))
      console.error('   → Import database.sql in phpMyAdmin first');
    process.exit(1);
  }
}

run();
