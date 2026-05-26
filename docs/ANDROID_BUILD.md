# Soljakten — Android-bygge & Play Store-release

Den här guiden går från noll till en `.aab`-fil som kan laddas upp till Google Play Console.

## Förutsättningar (engångs-setup)

1. **Android Studio** (senaste stabila). Installera även:
   - Android SDK Platform 34 (eller högre)
   - Android SDK Build-Tools 34.0.0+
   - Android SDK Command-line Tools
2. **JDK 17** (Capacitor 6 kräver Java 17, inte 21).
3. **Miljövariabler** (Windows):
   ```powershell
   $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
   $env:JAVA_HOME    = "C:\Program Files\Microsoft\jdk-17"
   $env:Path        += ";$env:ANDROID_HOME\platform-tools;$env:JAVA_HOME\bin"
   ```
4. **Play Console-konto** (engångsavgift 25 USD).

## Första gången: lägg till Android-plattformen

```powershell
cd C:\ai\soljakten
npm install                    # installerar @capacitor/* plugins
npm run build:web              # bygger dist/
npm run android:add            # skapar android/-mappen
npm run android:icons          # genererar launcher-ikoner (kräver "sharp")
npx cap sync android           # kopierar dist/ + plugins till android/
```

## Daglig utveckling

```powershell
npm run cap:sync               # bygger web + synkar android
npm run android:open           # öppnar Android Studio
```

I Android Studio: klicka **Run** för att deploya på emulator eller enhet via USB.

För live-reload mot din lokala backend, sätt i `.env.local`:

```
VITE_API_BASE=http://10.0.2.2:3000      # Android-emulator → host
# eller VITE_PROD_API_BASE=https://din-fly-dev-app.fly.dev
```

## Release-bygge för Play Store

### 1. Signeringsnyckel (engång)

```powershell
cd C:\ai\soljakten\android\app
keytool -genkey -v -keystore soljakten-release.keystore -alias soljakten -keyalg RSA -keysize 2048 -validity 10000
```

Spara lösenordet säkert — **förlorar du keystoren kan du aldrig publicera uppdateringar igen**. Backup till lösenordshanterare + offline-USB.

### 2. Konfigurera signering

Skapa `android/key.properties` (ligger redan i `.gitignore`):

```
storeFile=app/soljakten-release.keystore
storePassword=DITT_STORE_LÖSENORD
keyAlias=soljakten
keyPassword=DITT_KEY_LÖSENORD
```

Lägg till i `android/app/build.gradle` ovanför `android { }`-blocket:

```gradle
def keystoreProperties = new Properties()
def keystorePropertiesFile = rootProject.file('key.properties')
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}
```

Och inuti `android { }`:

```gradle
signingConfigs {
    release {
        keyAlias keystoreProperties['keyAlias']
        keyPassword keystoreProperties['keyPassword']
        storeFile file(keystoreProperties['storeFile'])
        storePassword keystoreProperties['storePassword']
    }
}
buildTypes {
    release {
        signingConfig signingConfigs.release
        minifyEnabled true
        shrinkResources true
        proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
    }
}
```

### 3. Bygg AAB

```powershell
npm run android:build
```

Output: `android\app\build\outputs\bundle\release\app-release.aab`.

### 4. Internal testing → Production

I [Play Console](https://play.google.com/console):

1. **Skapa app** → app-namn "Soljakten", svenska som standardspråk
2. **Internal testing** → ladda upp `.aab`, lägg till testers (e-postlista)
3. **App content** — fyll i:
   - **Privacy Policy URL**: `https://soljakten.fly.dev/privacy.html`
   - **Data safety**: deklarera att du samlar in e-post (för konto), platsdata (vid begäran), användargenererat innehåll (favoriter, anteckningar)
   - **Permissions**: `INTERNET`, `ACCESS_FINE_LOCATION` (om GPS används), `ACCESS_NETWORK_STATE`
   - **Content rating**: kör frågeformuläret (sannolikt PEGI 3 / Everyone)
   - **Target audience**: 13+
4. **Store listing** — krav:
   - Kort beskrivning (80 tecken)
   - Full beskrivning (4000 tecken)
   - App-ikon 512×512 (genereras i `android/app/src/main/play_store_512.png`)
   - Feature graphic 1024×500
   - Minst 2 screenshots per formfaktor (telefon, surfplatta valfritt)
5. **Production** → flytta upp från Internal testing efter QA. Första granskningen tar 1–7 dagar.

## Versionshantering

Vid varje release-bygge, höj `versionCode` och `versionName` i `android/app/build.gradle`:

```gradle
defaultConfig {
    applicationId "se.soljakten.app"
    minSdkVersion 22
    targetSdkVersion 34
    versionCode 2          // måste vara strikt högre än förra uploaden
    versionName "1.0.1"    // visas för användaren
}
```

## Felsökning

| Problem | Lösning |
|---|---|
| "SDK location not found" | Skapa `android/local.properties` med `sdk.dir=C:\\Users\\<du>\\AppData\\Local\\Android\\Sdk` |
| Vit skärm vid start | Kontrollera att `dist/` finns och att `npx cap sync` kördes efter build |
| API-anrop 0/CORS-fel | Lägg till `https://din-app.fly.dev` i `CORS_ALLOWED_ORIGINS` på servern |
| Google Sign-In funkar inte | Lägg till SHA-1-fingerprint för release-keystore i Google Cloud Console under OAuth-klient |
| "Insecure connection" | `android.allowMixedContent` är `false` — alla API-anrop måste vara HTTPS |

## SHA-1 för Google Sign-In

```powershell
keytool -list -v -keystore android\app\soljakten-release.keystore -alias soljakten
```

Kopiera SHA-1 till Google Cloud Console → APIs & Services → Credentials → din Android OAuth-klient.
