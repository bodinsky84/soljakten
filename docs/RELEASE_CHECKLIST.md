# Soljakten — Release-checklist

Stram, ordnad checklista för en faktisk release. För djupare bakgrund, se [ANDROID_BUILD.md](./ANDROID_BUILD.md).

> **Verifiera först:** kör `node scripts/pre-release-check.mjs`. Den failar med non-zero exit om någon konfig saknas.

---

## A. Engångs-setup (gör en gång per maskin/utvecklare)

### A.1 Fly.io
```powershell
# Installera flyctl: https://fly.io/docs/hands-on/install-flyctl/
fly auth login
fly apps create soljakten
fly volumes create soljakten_data --size 1 --region arn
```

### A.2 Secrets på Fly
```powershell
# JWT_SECRET måste vara ≥32 tecken slumpgenererad sträng
$jwt = -join ((1..48) | ForEach-Object { [char[]]'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[(Get-Random -Maximum 62)] })
fly secrets set JWT_SECRET="$jwt" --app soljakten
fly secrets set ADMIN_EMAIL="bodinsmail@gmail.com" --app soljakten
fly secrets set CORS_ALLOWED_ORIGINS="https://soljakten.fly.dev,capacitor://localhost,https://localhost" --app soljakten

# Frivilligt (men rekommenderat):
# fly secrets set GOOGLE_CLIENT_ID="<din-oauth-klient-id>.apps.googleusercontent.com" --app soljakten
# fly secrets set TICKETMASTER_API_KEY="<din-nyckel>" --app soljakten
```

### A.3 Android keystore (KRITISKT — engång för appens livstid)
```powershell
cd C:\ai\soljakten\android\app
keytool -genkey -v -keystore soljakten-release.keystore -alias soljakten -keyalg RSA -keysize 2048 -validity 10000
```

Skriv ner lösenorden direkt i **två** ställen:
1. Lösenordshanterare (Bitwarden / 1Password)
2. Offline USB i låst förvaring

Kopiera mallen och fyll i:
```powershell
cd C:\ai\soljakten\android
copy key.properties.example key.properties
notepad key.properties   # ersätt BYT_MIG-värdena
```

> ⚠️ `key.properties` och `*.keystore` är i `.gitignore` — committa **aldrig** dessa.

### A.4 Google Play Console
1. Köp utvecklarkonto på https://play.google.com/console (engångsavgift 25 USD).
2. Skapa app **"Soljakten"**, språk **svenska (sv-SE)**, kategori **Resor & lokalt**.
3. Använd texterna från [PLAY_STORE_LISTING.md](./PLAY_STORE_LISTING.md).

### A.5 Frivilligt — Google Sign-In
1. https://console.cloud.google.com → APIs & Services → Credentials.
2. Skapa OAuth 2.0-klient typ **Web** (för PWA) **och** typ **Android** (paket `se.soljakten.app`).
3. För Android-klienten: lägg in SHA-1 från release-keystoren:
   ```powershell
   keytool -list -v -keystore C:\ai\soljakten\android\app\soljakten-release.keystore -alias soljakten
   ```
4. Sätt klient-id i `.env`:
   ```
   VITE_GOOGLE_CLIENT_ID=<web-klient-id>.apps.googleusercontent.com
   GOOGLE_CLIENT_ID=<web-klient-id>.apps.googleusercontent.com
   ```
5. På Fly: `fly secrets set GOOGLE_CLIENT_ID="..." --app soljakten`.

---

## B. Varje release — server (Fly)

```powershell
cd C:\ai\soljakten

# 1. Kvalitetsgrindar
npm ci
npm run lint
npm test
npm run typecheck    # om scriptet finns; annars: npx tsc --noEmit
npm run build        # bygger både server och dist/

# 2. Pre-release-check (env, manifest, privacy, keystore-config)
node scripts/pre-release-check.mjs

# 3. Deploya
fly deploy --app soljakten

# 4. Verifiera
curl https://soljakten.fly.dev/healthz   # → 200 OK
curl https://soljakten.fly.dev/readyz    # → 200 OK (DB-ping)
fly logs --app soljakten
```

---

## C. Varje release — Android (AAB till Play Store)

```powershell
cd C:\ai\soljakten

# 1. Höj versionCode + versionName i android/app/build.gradle
#    versionCode måste vara STRIKT högre än senaste uppladdning.
#    versionName visas för användaren — semver rekommenderas (1.0.0 → 1.0.1).

# 2. Bygg web + synka Capacitor
npm run build:web
npx cap sync android

# 3. Bygg signerad AAB
cd android
.\gradlew bundleRelease

# Output:
#   C:\ai\soljakten\android\app\build\outputs\bundle\release\app-release.aab
```

### C.1 Verifiera AAB innan uppladdning
```powershell
# Storlek bör vara <20 MB för en MVP
Get-Item .\app\build\outputs\bundle\release\app-release.aab | Select-Object Length

# Verifiera signering (kräver bundletool eller jarsigner):
jarsigner -verify -verbose .\app\build\outputs\bundle\release\app-release.aab
```

### C.2 Ladda upp till Play Console
1. **Testning → Internal testing → Skapa ny release** → ladda upp AAB.
2. Granska "Release-anmärkningar" → spara svensk text (max 500 tecken).
3. Lägg testare under **Testers** (e-postlista). Maila länken till dig själv + 1–2 vänner.
4. Installera via **opt-in URL** på en riktig Android-enhet och rök-testa:
   - [ ] Inloggning (e-post eller Google)
   - [ ] Sök/visa platser på karta
   - [ ] Spara favorit
   - [ ] Be om rekommendation (no-AI fluöde — Open-Meteo + tips-bank)
   - [ ] Logga ut → logga in igen
   - [ ] Radera konto (städar upp ordentligt)
5. När allt fungerar: **Skicka för granskning → Production**.
6. Första granskningen tar 1–7 dagar. Senare uppdateringar oftast <24 h.

---

## D. Rollback

| Scenario | Åtgärd |
|---|---|
| Server-fel efter `fly deploy` | `fly releases list --app soljakten` → `fly releases revert <version> --app soljakten` |
| Trasig AAB i Play | Ladda upp ny build med högre versionCode + flagga gamla "Halted rollout" |
| Förlorad keystore | Du kan **inte** publicera uppdateringar. Skapa ny app i Play Console med nytt applicationId (`se.soljakten.app2`). **Detta är därför keystoren MÅSTE backas upp på två ställen.** |

---

## E. Efter publik release

- [ ] Aktivera **Play Integrity API** i Google Cloud Console (gratis, anti-fusk + anti-tampering).
- [ ] Sätt upp Crashlytics eller Sentry för krasch-rapportering (frivilligt — Soljakten samlar inte in detta idag).
- [ ] Lägg till `robots.txt` + `sitemap.xml` i `public/` för bättre SEO på webb-PWA:n.
- [ ] Skapa Google Search Console-property för soljakten.fly.dev.
- [ ] Rotera tidigare läckta Maps-/Ticketmaster-nycklar i Google Cloud Console (de finns kvar i git-historik).
