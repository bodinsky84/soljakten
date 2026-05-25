import Database from 'better-sqlite3';
import path from 'path';

const dbPath = path.join(process.cwd(), 'soljakten.db');
const db = new Database(dbPath);

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS places (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    lat REAL NOT NULL,
    lon REAL NOT NULL,
    type TEXT,
    description TEXT,
    website TEXT,
    phone TEXT,
    image_url TEXT,
    image_urls TEXT, -- JSON array of strings
    pets_allowed INTEGER, -- 0 or 1
    has_electricity INTEGER DEFAULT 0,
    has_water INTEGER DEFAULT 0,
    has_shower INTEGER DEFAULT 0,
    has_wifi INTEGER DEFAULT 0,
    has_latrine INTEGER DEFAULT 0,
    has_grill INTEGER DEFAULT 0,
    has_playground INTEGER DEFAULT 0,
    is_accessible INTEGER DEFAULT 0,
    source TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS user_favorites (
    user_id INTEGER NOT NULL,
    place_id INTEGER NOT NULL,
    tags TEXT, -- JSON array
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, place_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_routes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    title TEXT,
    holiday_type TEXT,
    route_data TEXT NOT NULL, -- JSON
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// Seed initial data if empty
const count = db.prepare('SELECT COUNT(*) as count FROM places').get() as { count: number };
if (count.count === 0) {
  const insert = db.prepare(`
    INSERT INTO places (name, lat, lon, type, description, website, phone, image_url, image_urls, pets_allowed, has_electricity, has_water, has_shower, has_wifi, has_latrine, has_grill, has_playground, is_accessible, source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const initialPlaces = [
    // Gästhamnar
    ["Marstrands Gästhamn", 57.8860, 11.5830, "Gästhamn", "Ikonisk hamn på västkusten med restauranger och fästning bredvid.", "https://marstrand.se", "0303-600 00", "https://images.unsplash.com/photo-1544551763-46a013bb70d5", JSON.stringify(["https://images.unsplash.com/photo-1544551763-46a013bb70d5", "https://images.unsplash.com/photo-1559136555-9303baea8ebd"]), 1, 1, 1, 1, 1, 1, 1, 0, 1, "Seed"],
    ["Sandhamns Gästhamn", 59.2889, 18.9142, "Gästhamn", "Stockholms skärgårds mest kända knutpunkt, livligt på sommaren.", "https://sandhamn.se", "08-571 530 00", "https://images.unsplash.com/photo-1559136555-9303baea8ebd", null, 1, 1, 1, 1, 0, 1, 0, 0, 1, "Seed"],
    ["Smögens Gästhamn", 58.3541, 11.2269, "Gästhamn", "Ligger längs den kända Smögenbryggan. Trästigar och färska skaldjur.", "https://smogen.se", "", "", null, 1, 1, 1, 1, 1, 1, 1, 0, 0, "Seed"],
    ["Visby Gästhamn", 57.6402, 18.2891, "Gästhamn", "Magisk miljö vid ringmuren på Gotland. Alliv och historia.", "https://visbygasthamn.se", "", "", null, 1, 1, 1, 1, 1, 1, 0, 1, 1, "Seed"],
    ["Borgholms Gästhamn", 56.8831, 16.6491, "Gästhamn", "Ölands soligaste stad, nära slott och nattliv.", "https://borgholm.se", "", "", null, 1, 1, 1, 1, 1, 1, 1, 1, 1, "Seed"],
    ["Ystad Marina", 55.4261, 13.8219, "Gästhamn", "Sydkusten, nära kontinenten och sandstränder.", "https://ystad.se", "", "", null, 1, 1, 1, 1, 0, 1, 1, 0, 1, "Seed"],
    ["Karlskrona Stadsmarina", 56.1600, 15.5866, "Gästhamn", "Mitt i världsarvsstaden Karlskrona.", "https://karlskrona.se", "", "", null, 1, 1, 1, 1, 1, 1, 1, 0, 1, "Seed"],
    ["Härnösands Gästhamn", 62.6323, 17.9427, "Gästhamn", "Porten till Höga Kusten, vindskyddad och central.", "https://harnosand.se", "", "", null, 1, 1, 1, 1, 1, 1, 1, 0, 1, "Seed"],

    // Ställplatser
    ["Bua Hamn Ställplats", 57.2405, 12.1130, "Ställplats", "Populär ställplats med makalös havsudsikt och fiskerestauranger.", "https://buahamn.se", "", "https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7", null, 1, 1, 1, 1, 0, 1, 1, 0, 1, "Seed"],
    ["Trosa Gästhamn & Ställplats", 58.8967, 17.5501, "Ställplats", "Vackert vid kanalen i pittoreska Trosa, perfekt för en helg.", "https://trosa.se", "", "", null, 1, 1, 1, 1, 1, 1, 1, 1, 1, "Seed"],
    ["Gränna Hamn Ställplats", 58.0255, 14.4622, "Ställplats", "Vid Vättern, nära polkagrisar och Visingsöfärjan.", "https://granna.se", "", "", null, 1, 1, 1, 1, 0, 1, 1, 1, 1, "Seed"],
    ["Lundåkrahamnen Landskrona", 55.8524, 12.8364, "Ställplats", "Vackra solnedgångar över Öresund.", "https://lundakrahamnen.se", "", "", null, 1, 1, 1, 1, 1, 1, 1, 1, 1, "Seed"],
    ["Stegeborgs Ställplats", 58.4411, 16.5983, "Ställplats", "Vid Göta Kanals mynning, nära slottsruinen.", "https://stegeborg.se", "", "", null, 1, 1, 1, 1, 0, 1, 1, 0, 1, "Seed"],
    
    // Campingar
    ["First Camp Kolmården", 58.6475, 16.4447, "Camping", "Familjefavorit vid Bråviken, nära djurparken.", "https://firstcamp.se/destination/kolmarden", "011-39 82 50", "", null, 1, 1, 1, 1, 1, 1, 1, 1, 1, "Seed"],
    ["Böda Sand", 57.2796, 17.0483, "Camping", "Sveriges lyxigaste och största camping på nordöstra Öland.", "https://bodasand.se", "0485-222 00", "https://images.unsplash.com/photo-1595133642398-38501193d56d", JSON.stringify(["https://images.unsplash.com/photo-1595133642398-38501193d56d", "https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7"]), 1, 1, 1, 1, 1, 1, 1, 1, 1, "Seed"],
    ["Leksand Strand", 60.7420, 14.9920, "Camping", "Siljans strand i Dalarna med Leksand Sommarland som granne.", "https://leksandstrand.se", "0247-138 00", "", null, 1, 1, 1, 1, 1, 1, 1, 1, 1, "Seed"],
    ["Pite Havsbad", 65.2366, 21.5366, "Camping", "Nordens Riviera, långa stränder och mycket sol.", "https://pitehavsbad.se", "0911-327 00", "", null, 1, 1, 1, 1, 1, 1, 1, 1, 1, "Seed"],
    ["Kneippbyn Resort", 57.6083, 18.2394, "Camping", "Grann med Pippi Långstrump på Gotland. Stort äventyrsbad.", "https://kneippbyn.se", "", "", null, 1, 1, 1, 1, 1, 1, 1, 1, 1, "Seed"],
    ["Daftö Resort", 58.9056, 11.1966, "Camping", "Piratcamping intill Strömstad, femstjärnig upplevelse.", "https://dafto.se", "0526-260 40", "", null, 1, 1, 1, 1, 1, 1, 1, 1, 1, "Seed"],
    ["Åre Camping", 63.3934, 13.0673, "Camping", "För fjälläventyraren, öppet året runt med magisk utsikt över Åreskutan.", "https://arecamping.se", "", "", null, 1, 1, 1, 1, 1, 1, 1, 0, 1, "Seed"],
  ];


  for (const p of initialPlaces) {
    insert.run(...p);
  }
}

export default db;
