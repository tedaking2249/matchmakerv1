// One-time job: encrypts messages that were stored before server-side encryption was added.
// Usage (PowerShell): set DATABASE_URL and MESSAGE_ENCRYPTION_KEY, then run: node encryptExisting.js
require('dotenv').config();
const db = require('./config/db');
const { seal, enabled } = require('./config/messageCrypto');

const TABLES = ['messages', 'room_messages', 'admin_messages'];

(async () => {
  if (!enabled()) throw new Error('Set MESSAGE_ENCRYPTION_KEY (64 hex characters) first.');
  try {
    await db.execute('ALTER TABLE admin_messages ALTER COLUMN message_text TYPE TEXT');
  } catch (e) {
    console.log('admin_messages: ' + e.message);
  }
  for (const table of TABLES) {
    let total = 0;
    for (;;) {
      let rows;
      try {
        [rows] = await db.execute(
          'SELECT message_id, message_text FROM ' + table +
          " WHERE message_text NOT LIKE 'enc1:%' AND message_text NOT LIKE 'e1:%' ORDER BY message_id LIMIT 200"
        );
      } catch (e) {
        console.log(table + ': skipped (' + e.message + ')');
        break;
      }
      if (!rows.length) break;
      for (const r of rows) {
        await db.execute('UPDATE ' + table + ' SET message_text = ? WHERE message_id = ?', [seal(r.message_text), r.message_id]);
      }
      total += rows.length;
    }
    console.log(table + ': encrypted ' + total + ' message(s)');
  }
  process.exit(0);
})().catch((e) => { console.error('Error:', e.message); process.exit(1); });
