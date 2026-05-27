// OSM-import för Soljakten.
//
// Hämtar svenska campings, gästhamnar och ställplatser från Overpass API
// och seedar (eller fyller på) places-tabellen. Idempotent via osm_id-index.
//
// Användning:
//   node scripts/import-osm.mjs                # läser ./soljakten.db
//   DB_PATH=/data/soljakten.db node scripts/import-osm.mjs   # Fly
//
// Overpass-mirror kan bytas via env: OVERPASS_URL=https://...
//
// Hämtar bara objekt med name-tag — utan namn finns ingen plats att visa.

import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';

const OVERPASS_URL = process.env.OVERPASS_URL || 'https://overpass-api.de/api/interpreter';
const DB_PATH = process.env.DB_PATH || path.resolve('soljakten.db');
const TIMEOUT_SEC = 180;

const QUERY = `
[out:json][timeout:${TIMEOUT_SEC}];
area["ISO3166-1"="SE"][admin_level=2]->.se;
(
  node["tourism"="camp_site"](area.se);
  way["tourism"="camp_site"](area.se);
  node["tourism"="caravan_site"](area.se);
  way["tourism"="caravan_site"](area.se);
  node["leisure"="marina"](area.se);
  way["leisure"="marina"](area.se);
);
out tags center;
`;

function mapType(tags) {
  if (tags.tourism === 'camp_site') return 'Camping';
  if (tags.tourism === 'caravan_site') return 'Ställplats';
  if (tags.leisure === 'marina') return 'Gästhamn';
  return 'Annat';
}

function bool(v) {
  if (!v) return 0;
  const s = String(v).toLowerCase();
  if (s === 'yes' || s === 'true' || s === 'designated' || s === 'permissive') return 1;
  return 0;
}

function wifiBool(v) {
  if (!v) return 0;
  const s = String(v).toLowerCase();
  if (s === 'wlan' || s === 'wifi' || s === 'yes') return 1;
  return 0;
}

function buildDescription(tags, type) {
  if (tags.description) return tags.description.slice(0, 400);

  const bits = [];
  if (tags.operator) bits.push(`Drivs av ${tags.operator}`);
  if (tags.capacity) bits.push(`Kapacitet: ${tags.capacity}`);
  if (tags['capacity:pitches']) bits.push(`${tags['capacity:pitches']} platser`);
  if (tags.opening_hours && tags.opening_hours !== '24/7') bits.push(`Öppettider: ${tags.opening_hours}`);
  if (tags.addr_city || tags['addr:city']) bits.push(`Ort: ${tags.addr_city || tags['addr:city']}`);

  if (bits.length === 0) return `${type} i Sverige (källa: OpenStreetMap).`;
  return bits.join(' · ');
}

function toRow(el) {
  const tags = el.tags || {};
  if (!tags.name) return null;

  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number') return null;

  const type = mapType(tags);
  const website = tags.website || tags['contact:website'] || tags.url || '';
  const phone = tags.phone || tags['contact:phone'] || '';

  return {
    name: tags.name.slice(0, 160),
    lat,
    lon,
    type,
    description: buildDescription(tags, type),
    website,
    phone,
    image_url: '',
    image_urls: null,
    pets_allowed: bool(tags.dog),
    has_electricity: bool(tags.power_supply) || bool(tags.power),
    has_water: bool(tags.drinking_water),
    has_shower: bool(tags.shower),
    has_wifi: wifiBool(tags.internet_access),
    has_latrine: bool(tags.toilets),
    has_grill: bool(tags.bbq) || bool(tags.barbecue),
    has_playground: bool(tags.playground),
    is_accessible: bool(tags.wheelchair),
    source: 'OSM',
    osm_id: el.id,
    osm_type: el.type,
    wikidata_id: tags.wikidata || null,
  };
}

// Lista mirrors — vissa instanser kräver User-Agent + Accept, vissa rate-limitar hårt.
const MIRRORS = (process.env.OVERPASS_URL ? [process.env.OVERPASS_URL] : [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]);

async function fetchOverpass() {
  let lastErr;
  for (const url of MIRRORS) {
    console.log(`→ Anropar Overpass: ${url}`);
    const t0 = Date.now();
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
          'User-Agent': 'Soljakten/1.0 (https://soljakten.fly.dev)',
        },
        body: 'data=' + encodeURIComponent(QUERY),
      });
      if (!res.ok) {
        lastErr = new Error(`Overpass HTTP ${res.status} från ${url}`);
        console.warn(`⚠ ${lastErr.message}`);
        continue;
      }
      const data = await res.json();
      console.log(`← ${data.elements?.length || 0} element på ${((Date.now() - t0) / 1000).toFixed(1)}s`);
      return data.elements || [];
    } catch (err) {
      lastErr = err;
      console.warn(`⚠ Fel mot ${url}: ${err.message}`);
    }
  }
  throw lastErr || new Error('Alla Overpass-mirrors misslyckades');
}

async function main() {
  if (!fs.existsSync(path.dirname(DB_PATH))) {
    throw new Error(`DB-mapp saknas: ${path.dirname(DB_PATH)}`);
  }

  const db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  const schemaCheck = db.prepare(
    "SELECT COUNT(*) AS c FROM pragma_table_info('places') WHERE name = 'osm_id'"
  ).get();
  if (!schemaCheck || schemaCheck.c === 0) {
    throw new Error('places.osm_id saknas — kör servern en gång först så migrations applas.');
  }

  const elements = await fetchOverpass();

  const rows = elements.map(toRow).filter(Boolean);
  console.log(`→ ${rows.length} valida rader (av ${elements.length}) efter filter`);

  const upsert = db.prepare(`
    INSERT INTO places (
      name, lat, lon, type, description, website, phone,
      image_url, image_urls,
      pets_allowed, has_electricity, has_water, has_shower,
      has_wifi, has_latrine, has_grill, has_playground, is_accessible,
      source, osm_id, osm_type, wikidata_id
    ) VALUES (
      @name, @lat, @lon, @type, @description, @website, @phone,
      @image_url, @image_urls,
      @pets_allowed, @has_electricity, @has_water, @has_shower,
      @has_wifi, @has_latrine, @has_grill, @has_playground, @is_accessible,
      @source, @osm_id, @osm_type, @wikidata_id
    )
    ON CONFLICT(osm_type, osm_id) WHERE osm_id IS NOT NULL DO UPDATE SET
      name = excluded.name,
      lat = excluded.lat,
      lon = excluded.lon,
      type = excluded.type,
      description = excluded.description,
      website = excluded.website,
      phone = excluded.phone,
      pets_allowed = excluded.pets_allowed,
      has_electricity = excluded.has_electricity,
      has_water = excluded.has_water,
      has_shower = excluded.has_shower,
      has_wifi = excluded.has_wifi,
      has_latrine = excluded.has_latrine,
      has_grill = excluded.has_grill,
      has_playground = excluded.has_playground,
      is_accessible = excluded.is_accessible,
      wikidata_id = excluded.wikidata_id,
      updated_at = CURRENT_TIMESTAMP
  `);

  const before = db.prepare('SELECT COUNT(*) AS c FROM places').get().c;
  const tx = db.transaction((batch) => {
    for (const r of batch) upsert.run(r);
  });
  tx(rows);
  const after = db.prepare('SELECT COUNT(*) AS c FROM places').get().c;
  const inserted = after - before;
  const updated = rows.length - inserted;
  console.log(`✓ Klart: ${inserted} infogade, ${updated} uppdaterade. Totalt platser i DB: ${
    db.prepare('SELECT COUNT(*) AS c FROM places').get().c
  }`);

  const byType = db.prepare(`
    SELECT type, COUNT(*) AS c FROM places GROUP BY type ORDER BY c DESC
  `).all();
  for (const t of byType) console.log(`   ${t.type.padEnd(12)} ${t.c}`);

  db.close();
}

main().catch((err) => {
  console.error('FEL:', err.message);
  process.exit(1);
});
