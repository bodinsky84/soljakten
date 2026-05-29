// Kvalitetsputs av geosearch-bilder: nollställ tematiskt felaktiga träffar
// (kyrkor/kapell, järnvägsstationer, stora kryssningsfärjor) tillbaka till tom
// image_url så klienten visar en varierad kategori-fallback istället.
//
// Skyddsregler mot falska träffar:
//   1. Sceniskt landmärke i filnamnet (slott/hamn/marina/sjö/strand/...) → BEHÅLL.
//   2. Platsen heter själv kyrka/kapell/kloster resp. station/järnväg → BEHÅLL
//      (då är filnamnet sannolikt platsen själv, t.ex. "Kyrkbakens hamn").
//   3. Endast namngivna kryssningsfärjor (Viking Cinderella, Silja Line ...)
//      rensas — små lokala färjor på vatten behålls (kan vara fina hamnmotiv).
//
// Rör ENDAST image_url-kolumnen. Idempotent. Dry-run som standard.
//
// Användning:
//   DB_PATH=/data/soljakten.db node scripts/polish-images.mjs            # dry-run
//   APPLY=1 DB_PATH=/data/soljakten.db node scripts/polish-images.mjs    # skriv

import Database from 'better-sqlite3';
import path from 'node:path';

const DB_PATH = process.env.DB_PATH || path.resolve('soljakten.db');
const APPLY = process.env.APPLY === '1';

const norm = (s) =>
  (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function fileName(url) {
  const m = (url || '').match(/FilePath\/([^?]+)/);
  return m ? decodeURIComponent(m[1]).replace(/_/g, ' ') : '';
}

// Sceniskt landmärke i filnamnet → bilden är (nästan) alltid bra, behåll.
const ALLOW =
  /(slott|castle|\bborg\b|fastn|hamn|harbou?r|marina|brygg|\bport\b|\bsjo\b|sjon|\blake\b|strand|beach|\bvik\b|fjall|naturreservat|\budde\b|holm|\bisland\b|fyr\b|lighthouse)/i;

// Fel motiv.
const CHURCH =
  /\b(kyrk\w*|kapell\w*|kloster\w*|church\w*|chapel\w*|cathedral|katedral|domkyrk\w*)\b/i;
const RAIL =
  /\b(jarnvag\w*|jvg|railway|bahnhof|station\w*|train\b|locomotive|\blok\b)\b/i;
const CRUISE = /(viking cinderella|\bcinderella\b|silja line|tallink|viking line)/i;

function decide(name, url) {
  const f = norm(fileName(url));
  const nm = norm(name);
  if (!f) return null;
  if (ALLOW.test(f)) return null; // scenisk → behåll
  if (CHURCH.test(f)) {
    if (/kyrk|kapell|kloster/.test(nm)) return null; // platsen är kyrkan
    return 'kyrka';
  }
  if (RAIL.test(f)) {
    if (/jarnvag|\bstation\b/.test(nm)) return null; // platsen är stationen
    return 'station';
  }
  if (CRUISE.test(f)) return 'farja';
  return null;
}

function main() {
  const db = new Database(DB_PATH);
  db.pragma('busy_timeout = 5000');

  const rows = db
    .prepare(
      "SELECT id, name, image_url FROM places WHERE image_url LIKE '%Special:FilePath%'",
    )
    .all();

  const hits = [];
  const counts = { kyrka: 0, station: 0, farja: 0 };
  for (const r of rows) {
    const reason = decide(r.name, r.image_url);
    if (reason) {
      hits.push({ ...r, reason });
      counts[reason]++;
    }
  }

  console.log(`→ ${rows.length} geosearch-bilder granskade`);
  console.log(
    `→ ${hits.length} att rensa  (kyrka ${counts.kyrka}, station ${counts.station}, farja ${counts.farja})`,
  );
  for (const h of hits) {
    console.log(`   [${h.reason}] ${h.name} ← ${fileName(h.image_url)}`);
  }

  if (!APPLY) {
    console.log('\n(DRY-RUN — inget skrivet. Sätt APPLY=1 för att rensa.)');
    db.close();
    return;
  }

  const upd = db.prepare(
    "UPDATE places SET image_url = '', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
  );
  const tx = db.transaction((list) => {
    for (const h of list) upd.run(h.id);
  });
  tx(hits);
  console.log(`\n✓ Rensade ${hits.length} bilder → tom image_url (fallback).`);
  db.close();
}

main();
