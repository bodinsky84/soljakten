import db from './db.ts';
const counts = db.prepare("SELECT type, COUNT(*) as count FROM places GROUP BY type").all();
console.log(JSON.stringify(counts, null, 2));
