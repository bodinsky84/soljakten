// Pre-release-kontroll för Soljakten.
//
// Verifierar att alla nödvändiga filer, secrets och konfigvärden är på plats
// innan AAB-bygge eller Fly-deploy. Failar med exit-code 1 om något saknas
// så att det går att hänga in i CI eller npm-scripts.
//
// Kör: node scripts/pre-release-check.mjs
//      node scripts/pre-release-check.mjs --android   (skipa server-checks)
//      node scripts/pre-release-check.mjs --server    (skipa Android-checks)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = new Set(process.argv.slice(2));
const checkAndroid = args.has('--android') || !args.has('--server');
const checkServer = args.has('--server') || !args.has('--android');

const results = [];
function add(level, msg, hint) {
  results.push({ level, msg, hint });
}
const ok = (m) => add('ok', m);
const warn = (m, h) => add('warn', m, h);
const fail = (m, h) => add('fail', m, h);

function exists(rel) {
  return fs.existsSync(path.join(ROOT, rel));
}
function readText(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

// ──────────────────────────────────────────────────────────
// Server / web
// ──────────────────────────────────────────────────────────
if (checkServer) {
  // package.json
  if (!exists('package.json')) {
    fail('package.json saknas');
  } else {
    const pkg = JSON.parse(readText('package.json'));
    const requiredScripts = ['build', 'test', 'lint'];
    for (const s of requiredScripts) {
      if (!pkg.scripts?.[s]) {
        fail(`package.json: scripts.${s} saknas`);
      } else {
        ok(`package.json: scripts.${s} finns`);
      }
    }
  }

  // dist/
  if (!exists('dist/index.html')) {
    warn('dist/index.html saknas', 'Kör `npm run build:web` innan release');
  } else {
    ok('dist/ är byggd');
  }

  // public/manifest.json — får inte längre nämna AI
  if (exists('public/manifest.json')) {
    const m = readText('public/manifest.json');
    if (/\bAI\b/i.test(m)) {
      fail('public/manifest.json nämner fortfarande "AI"',
        'Soljakten är no-AI sedan task #26–#29 — ta bort AI-referensen');
    } else {
      ok('manifest.json: ingen AI-referens');
    }
  } else {
    fail('public/manifest.json saknas');
  }

  // public/privacy.html — får inte nämna Gemini
  if (exists('public/privacy.html')) {
    const p = readText('public/privacy.html');
    if (/gemini/i.test(p)) {
      fail('public/privacy.html nämner fortfarande "Gemini"',
        'No-AI-pivoten gjordes 2026-05-26; uppdatera privacy.html');
    } else {
      ok('privacy.html: ingen Gemini-referens');
    }
  } else {
    fail('public/privacy.html saknas — Play Store kräver privacy policy-URL');
  }

  // server/services/ai.ts ska INTE finnas (utriven i Task #26)
  if (exists('server/services/ai.ts')) {
    fail('server/services/ai.ts finns', 'Den ska vara raderad enligt no-AI-arkitekturen');
  } else {
    ok('server/services/ai.ts är borttagen (no-AI)');
  }
  if (exists('server/services/recommend.ts')) {
    ok('server/services/recommend.ts finns (no-AI rekommendationer)');
  } else {
    fail('server/services/recommend.ts saknas');
  }

  // fly.toml
  if (exists('fly.toml')) {
    const t = readText('fly.toml');
    if (!/primary_region\s*=\s*"arn"/.test(t)) {
      warn('fly.toml: primary_region är inte "arn" (Stockholm)');
    } else {
      ok('fly.toml: primary_region = "arn"');
    }
    if (!/\[\[mounts\]\]/.test(t)) {
      fail('fly.toml: ingen volume-mount — DB:n överlever inte omstart');
    } else {
      ok('fly.toml: persistent volume konfigurerad');
    }
  } else {
    fail('fly.toml saknas');
  }

  // .env-skydd
  if (exists('.env')) {
    const gi = exists('.gitignore') ? readText('.gitignore') : '';
    if (!/^\.env/m.test(gi)) {
      fail('.env finns men .gitignore skyddar inte den', 'Lägg till `.env*` i .gitignore');
    } else {
      ok('.env är gitignored');
    }
  }
}

// ──────────────────────────────────────────────────────────
// Android
// ──────────────────────────────────────────────────────────
if (checkAndroid) {
  // capacitor.config.json
  if (exists('capacitor.config.json')) {
    const cap = JSON.parse(readText('capacitor.config.json'));
    if (cap.appId !== 'se.soljakten.app') {
      fail(`capacitor.config.json: appId är "${cap.appId}", förväntade "se.soljakten.app"`);
    } else {
      ok('capacitor.config.json: appId OK');
    }
    if (cap.android?.allowMixedContent === true) {
      fail('capacitor.config.json: android.allowMixedContent är true',
        'Måste vara false för Play Store — HTTPS-only');
    } else {
      ok('capacitor.config.json: allowMixedContent = false');
    }
  } else {
    fail('capacitor.config.json saknas');
  }

  // android/-mappen
  if (!exists('android/app/build.gradle')) {
    fail('android/app/build.gradle saknas',
      'Kör `npx cap add android` för att skapa Android-plattformen');
  } else {
    const g = readText('android/app/build.gradle');

    // applicationId
    if (!/applicationId\s+"se\.soljakten\.app"/.test(g)) {
      fail('build.gradle: applicationId är inte "se.soljakten.app"');
    } else {
      ok('build.gradle: applicationId OK');
    }

    // signing config
    if (!/signingConfigs\s*\{[\s\S]*?release/.test(g)) {
      fail('build.gradle: signingConfigs.release saknas');
    } else {
      ok('build.gradle: signingConfigs.release finns');
    }

    // proguard
    if (!/minifyEnabled\s+true/.test(g)) {
      warn('build.gradle: minifyEnabled är inte true', 'Rekommenderat för release-bygge');
    } else {
      ok('build.gradle: minifyEnabled = true');
    }
  }

  // AndroidManifest.xml
  if (exists('android/app/src/main/AndroidManifest.xml')) {
    const m = readText('android/app/src/main/AndroidManifest.xml');
    if (!/android\.permission\.INTERNET/.test(m)) {
      fail('AndroidManifest: INTERNET-permission saknas');
    } else {
      ok('AndroidManifest: INTERNET-permission OK');
    }
  }

  // key.properties (signering)
  if (!exists('android/key.properties')) {
    warn('android/key.properties saknas',
      'Behövs för signerad release-AAB. Kopiera från android/key.properties.example och fyll i.');
  } else {
    const kp = readText('android/key.properties');
    if (/BYT_MIG/.test(kp)) {
      fail('android/key.properties innehåller fortfarande "BYT_MIG"-platshållare');
    } else {
      ok('android/key.properties: ifylld');
    }

    // verifiera att keystoren faktiskt finns
    // storeFile i key.properties är relativ till android/app/build.gradle (Gradle-konvention)
    const storeMatch = kp.match(/storeFile\s*=\s*(.+)/);
    if (storeMatch) {
      const storePath = path.join(ROOT, 'android', 'app', storeMatch[1].trim());
      if (!fs.existsSync(storePath)) {
        fail(`Keystore-fil saknas på "android/app/${storeMatch[1].trim()}"`,
          'Kör scripts/generate-keystore.ps1 för att skapa den');
      } else {
        ok('Keystore-fil finns på disk');
      }
    }
  }

  // key.properties.example (mall för andra utvecklare)
  if (!exists('android/key.properties.example')) {
    warn('android/key.properties.example saknas (mall för nya utvecklare)');
  } else {
    ok('android/key.properties.example finns');
  }

  // launcher-ikoner
  const iconPath = 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png';
  if (!exists(iconPath)) {
    warn(`Launcher-ikon saknas (${iconPath})`,
      'Kör `npm run android:icons` (kräver `npm install --no-save sharp`)');
  } else {
    ok('Launcher-ikoner genererade');
  }

  // versionsbump-påminnelse
  if (exists('android/app/build.gradle')) {
    const g = readText('android/app/build.gradle');
    const vc = g.match(/versionCode\s+(\d+)/);
    const vn = g.match(/versionName\s+"([^"]+)"/);
    if (vc && vn) {
      ok(`build.gradle: versionCode=${vc[1]}, versionName="${vn[1]}"`);
      warn('Verifiera manuellt att versionCode är STRIKT högre än senaste uppladdade AAB');
    }
  }
}

// ──────────────────────────────────────────────────────────
// Output
// ──────────────────────────────────────────────────────────
const icons = { ok: '\x1b[32m✓\x1b[0m', warn: '\x1b[33m⚠\x1b[0m', fail: '\x1b[31m✗\x1b[0m' };
const order = { ok: 0, warn: 1, fail: 2 };
results.sort((a, b) => order[a.level] - order[b.level]);

let failures = 0;
let warnings = 0;
for (const r of results) {
  console.log(`${icons[r.level]} ${r.msg}`);
  if (r.hint) console.log(`   \x1b[2m↳ ${r.hint}\x1b[0m`);
  if (r.level === 'fail') failures++;
  if (r.level === 'warn') warnings++;
}

console.log();
console.log(`\x1b[1m${results.length} checks: ${results.length - failures - warnings} OK, ${warnings} varningar, ${failures} fel\x1b[0m`);

if (failures > 0) {
  console.log('\x1b[31mRelease BLOCKAD — fixa felen ovan innan du fortsätter.\x1b[0m');
  process.exit(1);
}
if (warnings > 0) {
  console.log('\x1b[33mKlar med varningar — gå igenom och bekräfta att de är OK.\x1b[0m');
}
process.exit(0);
