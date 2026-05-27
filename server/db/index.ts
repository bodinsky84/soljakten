import Database from 'better-sqlite3';
import path from 'path';
import { logger } from '../logger.ts';

const dbPath = process.env.DB_PATH || path.join(process.cwd(), 'soljakten.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS schema_version (
    version INTEGER PRIMARY KEY,
    applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

interface Migration {
  version: number;
  name: string;
  up: (db: Database.Database) => void;
}

const migrations: Migration[] = [
  {
    version: 1,
    name: 'baseline_schema',
    up: (db) => {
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
          image_urls TEXT,
          pets_allowed INTEGER,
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
          email TEXT UNIQUE,
          username TEXT UNIQUE,
          password_hash TEXT,
          google_sub TEXT UNIQUE,
          display_name TEXT,
          avatar_url TEXT,
          is_admin INTEGER NOT NULL DEFAULT 0,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          last_login_at DATETIME
        );

        CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
        CREATE INDEX IF NOT EXISTS idx_users_google_sub ON users(google_sub);

        CREATE TABLE IF NOT EXISTS user_favorites (
          user_id INTEGER NOT NULL,
          place_id INTEGER NOT NULL,
          tags TEXT,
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
          route_data TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS ai_cache (
          cache_key TEXT PRIMARY KEY,
          response TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          expires_at DATETIME NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_ai_cache_expires ON ai_cache(expires_at);

        CREATE TABLE IF NOT EXISTS ai_usage (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER,
          endpoint TEXT NOT NULL,
          ip TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
        );

        CREATE INDEX IF NOT EXISTS idx_ai_usage_user_day
          ON ai_usage(user_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_ai_usage_ip_day
          ON ai_usage(ip, created_at);
      `);
    },
  },
  {
    version: 2,
    name: 'osm_import_and_reviews',
    up: (db) => {
      db.exec(`
        ALTER TABLE places ADD COLUMN osm_id INTEGER;
        ALTER TABLE places ADD COLUMN osm_type TEXT;
        ALTER TABLE places ADD COLUMN wikidata_id TEXT;
        ALTER TABLE places ADD COLUMN avg_rating REAL NOT NULL DEFAULT 0;
        ALTER TABLE places ADD COLUMN rating_count INTEGER NOT NULL DEFAULT 0;

        CREATE UNIQUE INDEX IF NOT EXISTS idx_places_osm
          ON places(osm_type, osm_id) WHERE osm_id IS NOT NULL;
        CREATE INDEX IF NOT EXISTS idx_places_type ON places(type);
        CREATE INDEX IF NOT EXISTS idx_places_avg_rating ON places(avg_rating DESC);

        CREATE TABLE IF NOT EXISTS reviews (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          place_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
          comment TEXT,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(place_id, user_id),
          FOREIGN KEY (place_id) REFERENCES places(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_reviews_place ON reviews(place_id);
        CREATE INDEX IF NOT EXISTS idx_reviews_user ON reviews(user_id);

        CREATE TRIGGER IF NOT EXISTS trg_reviews_after_insert
        AFTER INSERT ON reviews
        BEGIN
          UPDATE places
          SET avg_rating = COALESCE((SELECT AVG(rating) FROM reviews WHERE place_id = NEW.place_id), 0),
              rating_count = (SELECT COUNT(*) FROM reviews WHERE place_id = NEW.place_id)
          WHERE id = NEW.place_id;
        END;

        CREATE TRIGGER IF NOT EXISTS trg_reviews_after_update
        AFTER UPDATE OF rating ON reviews
        BEGIN
          UPDATE places
          SET avg_rating = COALESCE((SELECT AVG(rating) FROM reviews WHERE place_id = NEW.place_id), 0),
              rating_count = (SELECT COUNT(*) FROM reviews WHERE place_id = NEW.place_id)
          WHERE id = NEW.place_id;
        END;

        CREATE TRIGGER IF NOT EXISTS trg_reviews_after_delete
        AFTER DELETE ON reviews
        BEGIN
          UPDATE places
          SET avg_rating = COALESCE((SELECT AVG(rating) FROM reviews WHERE place_id = OLD.place_id), 0),
              rating_count = (SELECT COUNT(*) FROM reviews WHERE place_id = OLD.place_id)
          WHERE id = OLD.place_id;
        END;
      `);
    },
  },
];

function runMigrations() {
  const applied = new Set(
    db.prepare('SELECT version FROM schema_version').all().map((r: any) => r.version),
  );

  for (const m of migrations) {
    if (applied.has(m.version)) continue;
    logger.info({ version: m.version, name: m.name }, 'Kör migration');
    const tx = db.transaction(() => {
      m.up(db);
      db.prepare('INSERT INTO schema_version (version) VALUES (?)').run(m.version);
    });
    tx();
  }
}

runMigrations();

export default db;
