# Soljakten — Play Store Listing (sv-SE)

Färdiga texter att klistra in i Google Play Console. Tecken-räknare angivna efter Google's gränser.

---

## App-info

| Fält | Värde |
|---|---|
| App-namn | **Soljakten** |
| Paket | `se.soljakten.app` |
| Standardspråk | Svenska (sv-SE) |
| Kategori | Resor och lokalt |
| Sekundär kategori | Väder |
| Innehållsklassificering | PEGI 3 / Alla åldrar |
| Målgrupp | 13+ |
| Innehåller annonser | Nej |
| Innehåller köp i appen | Nej |
| Pris | Gratis |

---

## Kort beschrivning (max 80 tecken)

> Följ solen i Sverige — hitta gästhamnar, ställplatser och campingar nära dig.

(78 tecken)

---

## Fullständig beskrivning (max 4000 tecken)

```
Soljakten är reseassistenten för dig som vill jaga solen i Sverige.

Appen samlar gästhamnar, ställplatser och campingplatser från hela landet
och hjälper dig hitta den plats som har bäst väder just nu — utan att
behöva hoppa mellan kartor, vädertjänster och bokningssajter.

★ Vad du kan göra med Soljakten

• Sök bland kurerade svenska gästhamnar, ställplatser, campingar och
  badstränder — alla med koordinater, kategori och praktiska tips.
• Se solprognos för 5 dagar framåt och få automatiskt förslag på den
  plats som har mest sol i din vald reskategori.
• Spara dina favoritplatser, planera resor och lägg till privata
  anteckningar och taggar för varje ställe.
• Få deterministiska, regelbaserade rekommendationer — appen använder
  ingen extern AI och skickar inte din position till tredjepart utan
  uttryckligt samtycke.
• Använd appen offline efter första laddning (PWA-läge) — perfekt när
  täckningen viker sig på campingen.

★ Hur det fungerar

Soljakten kombinerar Open-Meteo (öppen, gratis väder-API) med en intern
bank av kurerade svenska restips. Rekommendations-motorn körs på vår
egen server i Stockholm — ingen tredjeparts-AI, ingen profilering,
ingen reklam.

Logga in med e-post + lösenord eller med Google. Du äger din data:
exportera allt i JSON eller radera ditt konto med ett klick.

★ Vem är appen för?

• Husbils- och husvagnsentusiaster som planerar nästa runda
• Båtfolk som söker nästa gästhamn längs västkusten eller Mälaren
• Tältare och friluftsmänniskor som vill maximera soltimmarna
• Dagsutflyktare som vill veta var solen står just idag

★ Integritet

Vi säljer aldrig din data. Vi delar den inte med annonsörer. Vi
använder ingen tredjeparts-analys (Google Analytics, Facebook Pixel
eller liknande). Lösenord lagras hashade med bcrypt, all trafik
krypteras med TLS, och du kan när som helst exportera eller radera
dina uppgifter under Inställningar.

Läs vår fullständiga integritetspolicy:
https://soljakten.fly.dev/privacy.html

★ Kontakt

Frågor eller buggrapporter? Maila bodinsmail@gmail.com — utvecklaren
svarar personligen.

Häng med på resan. Hitta solen.
```

(räknat: ~1 850 tecken — väl under taket)

---

## Release-anmärkningar (max 500 tecken per release)

### v1.0.0 — Första släppet
```
Välkommen till Soljakten! Sök gästhamnar, ställplatser och campingar,
se solprognos för 5 dagar framåt, och få automatiskt förslag på den
plats med mest sol. Logga in med e-post eller Google, spara favoriter,
exportera din data när du vill. Ingen reklam, ingen tredjeparts-AI,
ingen profilering.
```

(298 tecken)

---

## Data Safety-formulär

| Datatyp | Samlas in? | Delas? | Syfte | Valfritt? |
|---|---|---|---|---|
| E-postadress | Ja | Nej | Konto-autentisering, kontakt | Krävs för konto |
| Namn | Ja (vid Google-login) | Nej | Visningsnamn | Frivilligt |
| Plats (ungefärlig/exakt) | Ja, tillfälligt | Nej | "Nära mig"-sökning, sol-prognos | Frivilligt |
| Användargenererat innehåll | Ja | Nej | Favoriter, anteckningar, taggar | Frivilligt |
| App-aktivitet | Ja, anonymt | Nej | Rate-limit / missbruksskydd | Krävs |
| IP-adress | Ja, tillfälligt | Nej | Säkerhet (rate-limit, loggar) | Krävs |

**Säkerhet:**
- ✅ Data krypteras under transport (TLS 1.2+)
- ✅ Användare kan begära radering (Inställningar → Radera konto)
- ✅ Vi följer Play Family Policy

**Inte tillämpligt / Nej:**
- Köp i appen — Nej
- Finansiell information — Nej
- Hälsa / fitness — Nej
- Meddelanden / SMS / e-post — Nej
- Bilder / video / ljud — Nej
- Filer / dokument — Nej
- Kalender / kontakter — Nej
- Enhets-ID / reklam-ID — Nej

---

## Behörigheter

| Behörighet | Varför |
|---|---|
| `INTERNET` | Anrop till backend (soljakten.fly.dev) för platser, väder och konto |
| `ACCESS_NETWORK_STATE` | Visa offline-meddelande vid förlorad anslutning |
| `ACCESS_COARSE_LOCATION` | "Hitta nära mig"-sökning (frivilligt, kräver samtycke) |
| `ACCESS_FINE_LOCATION` | Mer exakt position för "Hitta nära mig" (frivilligt) |

---

## Grafiska resurser som krävs

| Asset | Storlek | Plats i repo |
|---|---|---|
| App-ikon | 512 × 512 PNG (32-bit, transparent stöds inte) | `android/app/src/main/play_store_512.png` (genereras av `npm run android:icons`) |
| Feature graphic | 1024 × 500 PNG/JPG | **TODO — genereras manuellt** |
| Telefon-screenshots | minst 2, max 8 — 16:9 till 9:16 | **TODO — ta från en riktig enhet eller emulator** |
| Surfplatta-screenshots (7" + 10") | Frivilligt | Hoppa över för MVP |

**Förslag på screenshot-scener:**
1. Karta med pinnar (orange-tema, Stockholms skärgård)
2. Detaljvy av en gästhamn med sol-prognos
3. "Hitta sol nu"-vyn med rekommendation
4. Favoriter-listan
5. Mörkt läge på samma karta

---

## Kontakt / Support

| Fält | Värde |
|---|---|
| E-post | bodinsmail@gmail.com |
| Webbsida | https://soljakten.fly.dev |
| Integritetspolicy | https://soljakten.fly.dev/privacy.html |
| Användarvillkor | https://soljakten.fly.dev/terms.html (om den finns — annars hoppa över) |

---

## Innehållsklassificering (IARC-frågeformulär)

Förväntade svar:
- Våld: Nej
- Sex: Nej
- Vulgärt språk: Nej
- Kontrollerade ämnen: Nej
- Gambling/spel: Nej
- Användargenererat innehåll: Ja (anteckningar, men endast synligt för användaren själv — inget delningsflöde)
- Plats: Ja (frivilligt)
- Köp i appen: Nej

Förväntat resultat: **PEGI 3 / Everyone**.
