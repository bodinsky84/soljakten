import db from "./db.ts";
console.log(db.prepare("SELECT image_urls, image_url, name FROM places LIMIT 5").all());
