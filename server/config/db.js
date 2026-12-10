require('dotenv').config();
const { Pool, types } = require('pg');

types.setTypeParser(20, Number);
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10, idleTimeoutMillis: 300000, keepAlive: true });
pool.on('error', err => console.error('Database connection error:', err.message));

// Translate the project's MySQL-style SQL into PostgreSQL
function translate(sql) {
  let n = 0;
  return sql
    .replace(/"([^"]*)"/g, "'$1'")
    .replace(/\?(?=(?:[^']*'[^']*')*[^']*$)/g, () => `$${++n}`)
    .replace(/\bLIKE \$/g, 'ILIKE $')
    .replace(/CURDATE\(\)/g, 'CURRENT_DATE')
    .replace(/DATE_SUB\(NOW\(\), INTERVAL (\d+) DAY\)/g, "NOW() - INTERVAL '$1 days'")
    .replace(/\bAS ([a-z]+[A-Z]\w*)/g, 'AS "$1"');
}

async function run(client, sql, params = []) {
  const isInsert = /^\s*INSERT/i.test(sql);
  try {
    const res = await client.query(translate(sql) + (isInsert ? ' RETURNING *' : ''), params);
    if (res.command === 'SELECT') return [res.rows];
    const insertId = isInsert && res.rows[0] ? Object.values(res.rows[0])[0] : undefined;
    return [{ insertId, affectedRows: res.rowCount }];
  } catch (err) {
    if (err.code === '23505') err.code = 'ER_DUP_ENTRY';
    throw err;
  }
}

module.exports = {
  execute: (sql, params) => run(pool, sql, params),
  async getConnection() {
    const client = await pool.connect();
    let released = false;
    return {
      execute: (sql, params) => run(client, sql, params),
      beginTransaction: () => client.query('BEGIN'),
      commit: () => client.query('COMMIT'),
      rollback: async () => { if (!released) await client.query('ROLLBACK'); },
      release: () => { if (!released) { released = true; client.release(); } },
    };
  },
};
