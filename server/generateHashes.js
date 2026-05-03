/**
 * Run this once to see the correct bcrypt hashes:
 *   node generateHashes.js
 */
const bcrypt = require('bcryptjs');

async function main() {
  const adminHash = await bcrypt.hash('Admin@1234', 10);
  const userHash  = await bcrypt.hash('Test@1234',  10);
  console.log('Admin@1234 hash:', adminHash);
  console.log('Test@1234  hash:', userHash);
}
main();
