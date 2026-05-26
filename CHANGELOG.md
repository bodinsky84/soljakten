# Changelog

All notable changes to Soljakten are documented here. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) och projektet
använder [SemVer](https://semver.org/lang/sv/).

## [Unreleased]

### Att göra inför första release
- Användaren genererar Android-keystore (`keytool`)
- Användaren registrerar Play Console-konto (25 USD engångsavgift)
- Användaren sätter upp Fly.io-app + secrets

## [1.0.0] — 2026-05-26 (release-kandidat)

Första publika release. Fokus: fristående, integritetsvänlig MVP utan
extern AI, redo för Play Store-granskning.

### Added
- Android-plattform via Capacitor 6 (`android/` genererad, applicationId
  `se.soljakten.app`).
- Signerad release-build (gradle + proguard, conditional signing via
  `android/key.properties`).
- Android-permissions: `INTERNET`, `ACCESS_NETWORK_STATE`,
  `ACCESS_COARSE_LOCATION`, `ACCESS_FINE_LOCATION` (alla frivilliga).
- `docs/RELEASE_CHECKLIST.md` — exakta kommandon för Fly-deploy, keystore,
  AAB-bygge och Play Console-uppladdning.
- `docs/PLAY_STORE_LISTING.md` — färdiga svenska butikstexter, Data
  Safety-formulär och behörighetstabell.
- `docs/ANDROID_BUILD.md` — fullständig bygg-guide.
- `scripts/pre-release-check.mjs` — automatiserade pre-release-kontroller
  (`npm run release:check`).
- `android/key.properties.example` — mall för signeringsnycklar.
- `public/robots.txt` + `public/sitemap.xml` för SEO.
- OpenGraph- och Twitter-Card-meta i `index.html`.
- `/readyz`-endpoint med DB-ping.
- GitHub Actions CI (lint + test + build) på varje PR.
- Dependabot weekly för npm-uppdateringar.
- Husky pre-commit-hook: lint-staged + tsc + tests.

### Changed
- **No-AI-arkitektur**: Gemini-paketet och `GEMINI_API_KEY` är helt
  borttagna. Rekommendationer kör nu deterministiskt mot Open-Meteo
  `sunshine_duration` + kurerad svensk tips-bank.
- `server/services/recommend.ts` ersätter tidigare `ai.ts` —
  Haversine-baserad kandidatfiltrering (60–550 km), sun-score 1–10
  och deterministisk kategori-rotation via FNV-1a-hash.
- `server/services/sun.ts` cachar Open-Meteo-svar i 4 h i
  `ai_cache`-tabellen och fail-soft:ar till neutral 6h/dag vid nätfel.
- App-namn i manifest: "Soljakten — AI Solreseassistent" →
  "Soljakten — Solreseassistent".
- Integritetspolicy och användarvillkor uppdaterade för no-AI-arkitekturen.
- Bundling: `manualChunks` + lazy-load av recharts. Initial chunk
  ~499 KB / 152 KB gzip.
- JWT TTL satt till 30 dagar; HS256 Bearer, inga cookies → ingen CSRF.
- bcryptjs cost faktor 12.

### Removed
- `server/services/ai.ts` (Gemini-klient).
- Alla `Gemini`-, `GEMINI_API_KEY`- och `@google/genai`-referenser i
  src/, server/, public/, root-config och dokumentation.
- Användarsynliga AI-strängar i UI (`Lokal Guide AI` → `Lokal Guide`,
  `Planera AI Rutt` → `Planera Smart Rutt`, etc).
- Deprecated `bundledWebRuntime`-fält i `capacitor.config.json`.

### Security
- Helmet + CSP aktiverat i prod.
- CORS-whitelist: Capacitor-origins + env-konfigurerbar lista.
- express-rate-limit per IP och per användare på rekommendations-endpoints.
- Inga API-nycklar i klientbundlen — allt går via vår server.
- `.gitignore` täcker `.env*`, `*.db`, `*.keystore`, `*.jks` och
  `android/key.properties`.

### Tests
- 56/56 Vitest-tester gröna (8 testfiler):
  jwt, password, cors, validate, tips, locations, recommend, api.

### Known issues
- Capacitor 8-uppgradering deferred (transitive vulns är dev-only).
- `src/App.tsx` är fortfarande ~2 250 rader monolit — split till
  `features/`-moduler är nästa större refactor.
- Användaren behöver rotera tidigare läckta Maps- och Ticketmaster-nycklar
  som finns i git-historiken.
