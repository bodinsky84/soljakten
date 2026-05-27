import { describe, it, expect, beforeEach } from 'vitest';
import Database from 'better-sqlite3';

// Verifierar att reviews-tabellen + triggers håller places.avg_rating / rating_count
// i synk vid INSERT/UPDATE/DELETE och att upsert via ON CONFLICT(place_id, user_id)
// uppdaterar istället för att skapa duplicate.
//
// Tester kör på in-memory SQLite så de är hermetiska — ingen risk att förstöra
// den lokala soljakten.db.

function makeDb(): Database.Database {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE places (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      lat REAL NOT NULL,
      lon REAL NOT NULL,
      avg_rating REAL NOT NULL DEFAULT 0,
      rating_count INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE
    );
    CREATE TABLE reviews (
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

    CREATE TRIGGER trg_reviews_after_insert
    AFTER INSERT ON reviews
    BEGIN
      UPDATE places
      SET avg_rating = COALESCE((SELECT AVG(rating) FROM reviews WHERE place_id = NEW.place_id), 0),
          rating_count = (SELECT COUNT(*) FROM reviews WHERE place_id = NEW.place_id)
      WHERE id = NEW.place_id;
    END;

    CREATE TRIGGER trg_reviews_after_update
    AFTER UPDATE OF rating ON reviews
    BEGIN
      UPDATE places
      SET avg_rating = COALESCE((SELECT AVG(rating) FROM reviews WHERE place_id = NEW.place_id), 0),
          rating_count = (SELECT COUNT(*) FROM reviews WHERE place_id = NEW.place_id)
      WHERE id = NEW.place_id;
    END;

    CREATE TRIGGER trg_reviews_after_delete
    AFTER DELETE ON reviews
    BEGIN
      UPDATE places
      SET avg_rating = COALESCE((SELECT AVG(rating) FROM reviews WHERE place_id = OLD.place_id), 0),
          rating_count = (SELECT COUNT(*) FROM reviews WHERE place_id = OLD.place_id)
      WHERE id = OLD.place_id;
    END;
  `);
  return db;
}

const UPSERT_SQL = `
  INSERT INTO reviews (place_id, user_id, rating, comment, updated_at)
  VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
  ON CONFLICT(place_id, user_id) DO UPDATE SET
    rating = excluded.rating,
    comment = excluded.comment,
    updated_at = CURRENT_TIMESTAMP
`;

describe('reviews-triggers + upsert', () => {
  let db: Database.Database;
  let placeId: number;
  let userA: number;
  let userB: number;

  beforeEach(() => {
    db = makeDb();
    placeId = db.prepare('INSERT INTO places (name, lat, lon) VALUES (?, ?, ?)').run('Test-camping', 59.0, 18.0).lastInsertRowid as number;
    userA = db.prepare('INSERT INTO users (username) VALUES (?)').run('alice').lastInsertRowid as number;
    userB = db.prepare('INSERT INTO users (username) VALUES (?)').run('bob').lastInsertRowid as number;
  });

  function summary() {
    return db.prepare('SELECT avg_rating, rating_count FROM places WHERE id = ?').get(placeId) as { avg_rating: number; rating_count: number };
  }

  it('startar med 0 omdömen', () => {
    const s = summary();
    expect(s.rating_count).toBe(0);
    expect(s.avg_rating).toBe(0);
  });

  it('INSERT-trigger uppdaterar count + avg', () => {
    db.prepare(UPSERT_SQL).run(placeId, userA, 4, null);
    const s = summary();
    expect(s.rating_count).toBe(1);
    expect(s.avg_rating).toBe(4);
  });

  it('upsert på (place, user) uppdaterar betyg utan att öka count', () => {
    db.prepare(UPSERT_SQL).run(placeId, userA, 3, null);
    db.prepare(UPSERT_SQL).run(placeId, userA, 5, 'ändrade mig');
    const s = summary();
    expect(s.rating_count).toBe(1);
    expect(s.avg_rating).toBe(5);
    const rows = db.prepare('SELECT COUNT(*) AS c FROM reviews WHERE place_id = ? AND user_id = ?').get(placeId, userA) as { c: number };
    expect(rows.c).toBe(1);
  });

  it('flera användare ger snitt + ökar count', () => {
    db.prepare(UPSERT_SQL).run(placeId, userA, 5, null);
    db.prepare(UPSERT_SQL).run(placeId, userB, 3, null);
    const s = summary();
    expect(s.rating_count).toBe(2);
    expect(s.avg_rating).toBe(4);
  });

  it('DELETE räknar om snitt korrekt', () => {
    db.prepare(UPSERT_SQL).run(placeId, userA, 5, null);
    db.prepare(UPSERT_SQL).run(placeId, userB, 1, null);
    expect(summary().avg_rating).toBe(3);

    db.prepare('DELETE FROM reviews WHERE place_id = ? AND user_id = ?').run(placeId, userB);
    const s = summary();
    expect(s.rating_count).toBe(1);
    expect(s.avg_rating).toBe(5);
  });

  it('DELETE av enda omdömet nollställer både avg och count', () => {
    db.prepare(UPSERT_SQL).run(placeId, userA, 4, null);
    db.prepare('DELETE FROM reviews WHERE place_id = ? AND user_id = ?').run(placeId, userA);
    const s = summary();
    expect(s.rating_count).toBe(0);
    expect(s.avg_rating).toBe(0);
  });

  it('CASCADE: borttagen användare drar med sig sina omdömen + räknas om', () => {
    db.prepare(UPSERT_SQL).run(placeId, userA, 5, null);
    db.prepare(UPSERT_SQL).run(placeId, userB, 1, null);
    db.prepare('DELETE FROM users WHERE id = ?').run(userB);
    const s = summary();
    expect(s.rating_count).toBe(1);
    expect(s.avg_rating).toBe(5);
  });

  it('CHECK constraint avvisar rating utanför 1-5', () => {
    expect(() => db.prepare(UPSERT_SQL).run(placeId, userA, 6, null)).toThrow();
    expect(() => db.prepare(UPSERT_SQL).run(placeId, userA, 0, null)).toThrow();
  });
});
