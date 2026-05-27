# Release Notes — Soljakten 1.0.1

**versionCode:** 2
**versionName:** 1.0.1
**Datum:** 2026-05-27
**AAB:** `android/app/build/outputs/bundle/release/app-release.aab` (1.83 MB)

---

## Vad är nytt (sv-SE)

Kort version (≤ 500 tecken — Play Console-fält "What's new"):

```
Större platsdatabas: över 2 300 nya campings, gästhamnar och ställplatser från OpenStreetMap, många med bilder. Nya betyg och recensioner — sätt stjärnor och dela tips med andra resenärer. Snabbare start och stabilitetsfixar.
```

## Vad är nytt (en-US)

```
Bigger place database: 2,300+ new campsites, marinas and stopovers from OpenStreetMap — many with photos. New ratings and reviews — leave stars and share tips with other travellers. Faster startup and stability fixes.
```

---

## Tekniska ändringar sedan 1.0.0

- OSM-import: 2 338 svenska platser (camp_site, caravan_site, marina) via Overpass API
- Wikimedia-bildberikning: 31 platser med wikidata P18 → Commons FilePath
- Nya `reviews`-tabell + API (`/api/reviews`)
- Frontend: stjärnvälj-UI + visning av snitt-betyg
- OSM-bootstrap som körs automatiskt vid tom DB (idempotent guard via `places.osm_id`)
- Mer robust Overpass-anrop: User-Agent + Accept-headers + mirror-fallback
- Schema: partial unique index `idx_places_osm(osm_type, osm_id) WHERE osm_id IS NOT NULL`

## Pre-release-checklist

- [x] `npm run pre-release` — 22 checks, 0 failures
- [x] Fly.io: deploy grön, `/healthz` + `/readyz` 200
- [x] Production DB: 2 358 platser (20 seed + 2 338 OSM)
- [x] Capacitor sync mot `dist/` (versionCode 2)
- [x] Signerad AAB med upload-keystore
- [x] Privacy policy oförändrad — ingen ny datainsamling, ingen tredjepartsanalys

## Uppladdning till Play Console

1. Logga in → Soljakten → **Release** → **Production** → **Create new release**
2. Ladda upp `app-release.aab`
3. Klistra in sv-SE och en-US "What's new" från ovan
4. Granska → **Start rollout to production**
5. Review-tid: typ 1–7 dagar (kortare än 1.0.0 eftersom Capacitor-bundlet är oförändrat)
