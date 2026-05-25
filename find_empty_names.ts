import db from "./db.ts";
console.log(db.prepare("SELECT * FROM places WHERE name = '' OR name IS NULL OR name LIKE '%Mock%' OR name LIKE '%Test%' LIMIT 5").all());
