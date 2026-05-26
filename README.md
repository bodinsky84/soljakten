# Soljakten

**Fristående solrese- och campingassistent för Sverige.** Hittar bästa solläge baserat på live väderdata från Open-Meteo, planerar dagsturer, sparar favoriter, fungerar offline (PWA) och kan paketeras till Android via Capacitor. Ingen extern AI-tjänst krävs — rutter rankas deterministiskt mot väderprognosen och tipsen kommer från en kurerad svensk bank.

> Status: produktionsförberedd MVP. Webb-PWA klar. Android-bygge konfigurerat men kräver Android Studio + signeringsnyckel innan första Play Store-upload.

---

## Tech stack

**Frontend**
- React 19 + TypeScript + Vite 6
- Leaflet (kartor, OpenStreetMap-tiles)
- Service worker (egen, versionerad) — app shell precache + SWR för tiles
- Capacitor 6 (Android-paketering, plugins för splash/statusbar/back-button)

**Backend**
- Node 22 + Express
- better-sqlite3 (persistens via Fly.io volume)
- jose (JWT, Bearer-auth)
- bcryptjs (lösenord)
- zod (request-validering)
- pino (strukturerad logg med secret-redaction)
- helmet + CSP + express-rate-limit
- google-auth-library (Google Sign-In verifiering)

**Tredjepart**
- Open-Meteo (väder, ingen nyckel krävs)
- Ticketmaster Discovery API (events, server-side proxy)
- OpenStreetMap tiles (ODbL-attribuering)

**Infra**
- Multi-stage Dockerfile (Node 22 bookworm-slim)
- Fly.io deployment med persistent volume för SQLite
- GitHub Actions CI/CD

---

## Snabbstart

```powershell
git clone <repo>
cd soljakten
npm install
cp .env.example .env.local
# Fyll i JWT_SECRET (minst 32 tecken), m.fl.
npm run dev
```

Öppna http://localhost:5173.

### Obligatoriska miljövariabler

Se `.env.example` för fullständig lista. Minimum för utveckling:

| Variabel | Syfte |
|---|---|
| `JWT_SECRET` | Sign/verify-nyckel för access tokens. Generera med `openssl rand -hex 32`. |
| `TICKETMASTER_API_KEY` | Events. |
| `GOOGLE_CLIENT_ID` | OAuth-verifiering server-side (samma som klient). |
| `VITE_GOOGLE_CLIENT_ID` | Google Sign-In klient. |
| `VITE_API_BASE` | Tom i dev (samma origin). Sätt för Capacitor-bygge. |
| `CORS_ALLOWED_ORIGINS` | Komma-separerade origins som får cross-origin-anropa API:t (utöver Capacitor-defaults). |

---

## Arkitektur

```
soljakten/
├── src/                       # React-frontend
│   ├── App.tsx                # Huvudkomponent (modulariseras successivt → features/)
│   ├── components/            # UI-byggblock
│   ├── services/              # API-wrappers (auth, ai, account, favorites...)
│   ├── lib/
│   │   ├── api.ts             # Centraliserad fetch m. Bearer-token + API_BASE-routing
│   │   └── capacitor-init.ts  # Native-bootstrap (statusbar, splash, back-button)
│   └── main.tsx               # Entry + service worker-registrering + ErrorBoundary
├── server/                    # Express-backend
│   ├── index.ts               # App composition (helmet, rate-limit, CORS, routes)
│   ├── config.ts              # zod-validerad env
│   ├── db.ts                  # SQLite + migrations (schema_version-tabell)
│   ├── middleware/            # auth, cors, error, logger
│   ├── routes/                # auth, account (GDPR), ai, favorites, routes, admin, events
│   └── services/              # recommend (Open-Meteo + DB), sun, tips, cache, quota
├── public/
│   ├── manifest.json          # PWA-manifest
│   ├── service-worker.js      # v4: precache + SWR
│   ├── icons/                 # Egen-hostade SVG (any + maskable)
│   ├── privacy.html           # GDPR-policy (sv)
│   └── terms.html             # Användarvillkor (sv)
├── android/                   # Capacitor-genererat (commitas, men keystores ignoreras)
├── scripts/
│   └── generate-android-icons.mjs   # sharp-baserad ikongenerator
├── docs/
│   └── ANDROID_BUILD.md       # Komplett Play Store-guide
├── capacitor.config.json
└── Dockerfile
```

### Datalagring

SQLite-fil under `/data/soljakten.db` (Fly-volume i prod, `./data/` i dev). Migrationer körs vid uppstart via `schema_version`-tabellen i `server/db.ts`. Tabeller: `users`, `favorites`, `routes`, `ai_cache` (Open-Meteo-prognoser, 4h TTL), `ai_usage` (rate-limit-räknare, kvarstår av historiska skäl).

### Auth-flöde

1. Klient skickar `POST /api/auth/login` eller `/api/auth/google` med credential.
2. Server verifierar (bcrypt / Google ID-token), returnerar JWT (jose, HS256, 7d TTL).
3. Klient lagrar token i `localStorage` (web) eller `Capacitor Preferences` (native).
4. Alla skyddade endpoints kräver `Authorization: Bearer <token>` → `requireUser`-middleware.

### Rekommendations-arkitektur (no-AI)

Soljakten kör helt utan extern AI-tjänst. Rekommendationer är deterministiska, datadrivna och fungerar offline-friendly i hela serverstacken.

- Klient → `/api/ai/{route,tip,daily}` (URL-prefix kvar av bakåtkompatibilitets-skäl; rate-limit per user + IP).
- **Route-rekommendation** (`server/services/recommend.ts`): kandidater plockas från svensk geokod-bank (`server/constants/locations.ts`, ~50 orter), filtreras på avstånd 60–550 km från startorten (Haversine), rankas via Open-Meteo `sunshine_duration` (5-dagars batch-prognos), och berikas med 3 närmaste DB-platser av matchande kategori (Camping/Gästhamn/Ställplats).
- **Open-Meteo-cache** (`server/services/sun.ts`): nyckel per dag + koord-bucket, 4h TTL i `ai_cache`. Fail-soft: nätfel → neutral 6h/dag så ranking inte kraschar.
- **Tips-bank** (`server/services/tips.ts`): kurerad svensk text per typ (Gästhamn/Ställplats/Camping/Annat) + 15 "Dagens sol-tips". FNV-1a-hash på plats-namn (eller datum+locKey) ger deterministisk men varierad rotation utan dubbletter mellan platser/dagar.
- **Kvot/rate-limit**: `ai_usage` räknar anrop per user/IP. 60/dygn (user), 30/dygn (gäst). Tabellnamn behållna av historiska skäl.

Inga API-nycklar krävs för rekommendationer. Open-Meteo är gratis och nyckelfri.

---

## Säkerhet

| Kontroll | Implementation |
|---|---|
| Lösenord-hash | bcryptjs (cost 12) |
| Tokens | JWT HS256, 7d TTL, Bearer-header (ej cookies → ingen CSRF) |
| Input-validering | zod på alla request-bodies |
| CSP | helmet i prod, restriktiv default + tile-/font-origins |
| Rate limit | express-rate-limit, per-IP + per-user på AI-endpoints |
| CORS | Whitelist (Capacitor-origins + env-lista), inga wildcards |
| Secret-redaction | pino redacts `password`, `token`, `apiKey`, `Authorization` |
| Mixed content | Capacitor `allowMixedContent: false`, server kräver HTTPS i prod |
| SQL-injection | better-sqlite3 prepared statements överallt |
| Beroenden | `npm audit` i CI, Capacitor 8-uppgradering planerad |

**Aldrig i git:** `.env*`, `*.db`, `*.keystore`, `*.jks`, `android/key.properties`.

---

## GDPR

- **Integritetspolicy:** `/privacy.html` (svenska, IMY-anpassad).
- **Användarvillkor:** `/terms.html`.
- **Exportera data:** `GET /api/account/export` → JSON-bundle (profil, favoriter, rutter, ai_usage 30d).
- **Radera konto:** `DELETE /api/account` → hård delete (transaktion, ON DELETE CASCADE).
- UI: Profil-menyn har "Min data (GDPR)"-sektion med båda funktionerna (dubbel-bekräftelse för radering).
- Dataansvarig: bodinsmail@gmail.com. Klagomål: [IMY](https://www.imy.se).

---

## Deploy (Fly.io)

```powershell
fly launch --no-deploy            # första gången
fly volumes create soljakten_data --region arn --size 1
fly secrets set JWT_SECRET=... TICKETMASTER_API_KEY=... GOOGLE_CLIENT_ID=... CORS_ALLOWED_ORIGINS=https://soljakten.fly.dev
fly deploy
```

`fly.toml` mountar volymen på `/data`. Healthcheck mot `/api/health`.

CI/CD: `.github/workflows/deploy.yml` deployar vid push till `main` (kräver `FLY_API_TOKEN` som secret).

---

## Android (Play Store)

Komplett guide: **[docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md)**.

Kort version:

```powershell
npm run build:web
npm run android:add       # första gången
npm run android:icons     # kräver sharp
npm run cap:sync          # build + cap sync
npm run android:open      # öppnar Android Studio
# För release:
npm run android:build     # producerar app-release.aab
```

**Kritiskt:** signeringsnyckeln (`android/app/*.keystore`) får ALDRIG förloras eller checkas in. Förlust = inga fler app-uppdateringar på Play Store, någonsin. Backup till lösenordshanterare + offline-USB.

---

## Skript

| Kommando | Vad det gör |
|---|---|
| `npm run dev` | Vite dev + tsx server (parallellt) |
| `npm run build` | Bygger client + server för prod |
| `npm run build:web` | Bara client-bygget (`dist/`) |
| `npm run start` | Startar prod-server från `dist/` |
| `npm run cap:sync` | Web-build + `npx cap sync android` |
| `npm run android:open` | Öppnar Android Studio |
| `npm run android:build` | Full release-build → AAB |
| `npm run android:icons` | Genererar launcher-ikoner från SVG |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |

---

## Testning

Vitest är konfigurerad — enhetstester för auth (JWT, bcrypt), CORS-middleware och klient-API-wrapper finns under `server/__tests__/` och `src/lib/__tests__/`.

```powershell
npm test          # kör alla tester en gång
npm run test:watch # watch-mode under utveckling
npm run lint      # tsc --noEmit
```

E2E-rökprov (manuellt):
1. `npm run dev`
2. Skapa konto → login → spara favorit → hämta AI-tip → exportera data → radera konto.
3. Installera som PWA (Chrome → "Installera app").
4. Stäng av nätet → öppna app → bekräfta att shell + favoriter laddar.

---

## Bidra

Privat projekt. PRs välkomna efter avstämning. Följ:
- Conventional Commits (`feat:`, `fix:`, `chore:`...)
- Inga secrets i kod eller historik. Använd `git filter-repo` om något läcker.
- Aldrig `--no-verify` på commits.

---

## Licens

Proprietär (privat). OSM-data under [ODbL](https://www.openstreetmap.org/copyright). Ikoner är egenproducerade SVG.
