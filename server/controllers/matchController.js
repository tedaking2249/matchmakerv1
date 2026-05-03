const db = require('../config/db');

exports.getDiscoveryProfiles = async (req, res) => {
    try {
        const userId = req.user.id; // From your Auth Middleware

        // 1. Get the current user's gender to show the opposite
        const [userRows] = await db.execute('SELECT gender FROM users WHERE user_id = ?', [userId]);
        if (userRows.length === 0) return res.status(404).json({ message: "User not found" });
        
        const userGender = userRows[0].gender;
        const targetGender = userGender === 'Male' ? 'Female' : 'Male';

        // 2. SQL Query to find profiles:
        // - Joins 'users' and 'profiles'
        // - Filters by opposite gender
        // - Excludes users already Liked/Skipped by this user
        const query = `
            SELECT u.user_id, u.full_name, p.age, p.major, p.bio, p.profile_picture 
            FROM users u
            JOIN profiles p ON u.user_id = p.user_id
            WHERE u.gender = ? 
            AND u.user_id != ?
            AND u.user_id NOT IN (
                SELECT receiver_id FROM interactions WHERE sender_id = ?
            )
            LIMIT 20
        `;

        const [profiles] = await db.execute(query, [targetGender, userId, userId]);
        
        res.json(profiles);
    } catch (error) {
        console.error("Discovery Error:", error);
        res.status(500).json({ message: "Database query failed" });
    }
};

exports.handleInteraction = async (req, res) => {
    try {
        const { receiverId, type } = req.body;
        const senderId = req.user.id;

        await db.execute(
            'INSERT INTO interactions (sender_id, receiver_id, action_type) VALUES (?, ?, ?)',
            [senderId, receiverId, type]
        );

        res.json({ message: "Interaction recorded" });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};