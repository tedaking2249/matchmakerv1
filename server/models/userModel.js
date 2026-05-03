const db = require('../config/db');

const User = {
    // Find user by email for login
    findByEmail: async (email) => {
        const [rows] = await db.execute('SELECT * FROM users WHERE email = ?', [email]);
        return rows[0];
    },

    // Create new user during registration
    create: async (userData) => {
        const { full_name, email, password_hash, gender, role } = userData;
        const [result] = await db.execute(
            'INSERT INTO users (full_name, email, password_hash, gender, role) VALUES (?, ?, ?, ?, ?)',
            [full_name, email, password_hash, gender, role || 'User']
        );
        return result.insertId;
    }
};

module.exports = User;