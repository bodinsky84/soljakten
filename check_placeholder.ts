import db from "./db.ts";
console.log(db.prepare("SELECT * FROM places WHERE name LIKE '%laceholder%' OR name LIKE '%Mock%'").all());
