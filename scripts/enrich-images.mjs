// Berikar places-tabellen med bilder.
//
// För platser med wikidata_id: slå upp P18 (image) i Wikidata och konstruera
// Commons-thumbnail-URL. Annars: behåll image_url tom (klienten visar fallback).
//
// Idempotent: hoppar platser som redan har image_url.
// Skonsam mot Wikidata: 1 req åt gången, 200ms paus, bryter vid 429.
//
// Användning:
//   node scripts/enrich-images.mjs                # ./soljakten.db
//   DB_PATH=/data/soljakten.db node scripts/enrich-images.mjs

import Database from 'better-sqlite3';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve('soljakten.db');
const PAUSE_MS = Number(process.env.PAUSE_MS || 200);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchCommonsImage(qid) {
  const url = `https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Soljakten/1.0 (https://soljakten.fly.dev)' },
  });
  if (res.status === 429) throw new Error('RATE_LIMIT');
  if (!res.ok) return null;
  const data = await res.json();
  const claims = data.entities?.[qid]?.claims?.P18;
  if (!claims || claims.length === 0) return null;
  const filename = claims[0]?.mainsnak?.datavalue?.value;
  if (!filename) return null;

  const safe = filename.replace(/ /g, '_');
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(safe)}?width=800`;
}

async function main() {
  const db = new Database(DB_PATH);

  const targets = db.prepare(`
    SELECT id, name, wikidata_id
    FROM places
    WHERE wikidata_id IS NOT NULL
      AND wikidata_id != ''
      AND (image_url IS NULL OR image_url = '')
  `).all();

  console.log(`→ ${targets.length} platser med wikidata_id utan bild`);

  const update = db.prepare('UPDATE places SET image_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?');
  let found = 0;

  for (const p of targets) {
    try {
      const url = await fetchCommonsImage(p.wikidata_id);
      if (url) {
        update.run(url, p.id);
        found++;
        if (found % 10 === 0) console.log(`   ✓ ${found} bilder hittade`);
      }
    } catch (err) {
      if (err.message === 'RATE_LIMIT') {
        console.warn('⚠ Rate-limit från Wikidata — stannar.');
        break;
      }
      console.warn(`⚠ Fel för ${p.name} (${p.wikidata_id}): ${err.message}`);
    }
    await sleep(PAUSE_MS);
  }

  console.log(`✓ Klart: ${found} bilder via Wikimedia Commons`);
  db.close();
}

main().catch((err) => {
  console.error('FEL:', err.message);
  process.exit(1);
});
