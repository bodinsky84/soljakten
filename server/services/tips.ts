// Kurerad bank med svenska soljägar-tips. Roterar deterministiskt på datum + plats-hash.
// Ingen AI, ingen extern tjänst — appen kan köra helt fristående.

const PLACE_TIPS_BY_TYPE: Record<string, string[]> = {
  Gästhamn: [
    'Boka platsen i förväg på sommaren — populära hamnar fylls redan vid lunchtid.',
    'Kolla väderprognosen kvällen innan; västkusten kan vrida snabbt på vinden.',
    'Ta med en mygg-skydd-spray, särskilt vid skymningen i skärgården.',
    'Använd kvällen till en promenad längs bryggan, de bästa restaurangerna har ofta korta köer efter 20.',
    'Många hamnar har gästkort som ger rabatt på dusch och tvätt — fråga vid ankomst.',
    'Soluppgången är magisk från fördäcket; sätt klockan 30 min innan.',
  ],
  Ställplats: [
    'Många ställplatser har servicestation för latrintömning — passa på vid ankomst.',
    'Parkera så att soldäcksdörren öppnas mot väster för kvällssol.',
    'Ta med markmatta — flera ställplatser har grusyta som blir dammig.',
    'Kontrollera elhakar i förväg; CEE-formen kan variera mellan platser.',
    'Många ställplatser ligger nära cykelleder, ta med cykel om plats finns.',
    'Lägg in en eftermiddagsfika — många ställplatser ligger nära lokala bagerier.',
  ],
  Camping: [
    'Boka utsiktstomt nära skogskant — mer skugga middags och mindre sol-stress i tältet.',
    'Spräng-sätt tältpluggar djupt, sommarregn kommer fortare än prognosen säger.',
    'Köp ved på plats istället för att frakta egen — det är ofta torrare och billigare.',
    'Många campingar har morgonbad-tradition, fråga grannen vart de simmar.',
    'Receptionen vet alltid bästa utflyktsmålet inom 10 km — fråga första dagen.',
    'Solpanelen på taket vill ha 35-grader-vinkel mot söder för bästa laddning.',
    'Plocka upp wifi-kod direkt vid ankomst, signalen är ofta starkast vid receptionen.',
  ],
  Annat: [
    'Stanna en extra natt om vädret slår om till sol — bästa upplevelserna är inte alltid planerade.',
    'Spara koordinaterna i offline-kartan innan du åker, mobiltäckning kan svikta.',
    'Solskyddsfaktor 50 även när det är molnigt — UV-strålarna går igenom.',
  ],
};

const DAILY_SUN_TIPS = [
  'Idag är en perfekt dag för en paus vid kusten — solen står som högst kring 13.',
  'Tag med kepsen — UV-index toppar mitt på dagen även denna årstid.',
  'Bästa solljuset är ofta första timman efter lunch; planera utflykten då.',
  'Glöm inte vatten i bilen — sommarvärme bygger upp snabbt i kupén.',
  'Kvällssolen längs västkusten ger fantastiska skuggor — bra för foton kring 19-20.',
  'Solnedgång ikväll är en bra anledning att ta båten ut innan middag.',
  'Norra Sverige bjuder på extra långa ljusa kvällar nu — utnyttja dem.',
  'Strandvädret blir bäst när vinden ligger på från land — kolla vindriktning innan du åker.',
  'Skugga mitt på dagen är skönt, sol morgon och eftermiddag är magisk.',
  'Ett tunt linne i ryggsäcken sparar dig från svalka när kvällen kommer.',
  'Tag en paus i skuggan var 90:e minut — soljakt är inte sol-marathon.',
  'Söderlägen vinner ofta över sjöutsikt om du jagar maxsol.',
  'Den första svalkande badet är alltid bäst innan 11.',
  'Sätt på en solkräm-påminnelse — många glömmer påfyllning efter två timmar.',
  'En liten parasoll i bagaget gör skillnad på stenstrand utan träd.',
];

// FNV-1a 32-bit hash — deterministisk, snabb, ingen dep.
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function getPlaceTip(placeName: string, type: string, _description: string): Promise<string> {
  const bucket = PLACE_TIPS_BY_TYPE[type] ?? PLACE_TIPS_BY_TYPE.Annat;
  const idx = hash(placeName.toLowerCase()) % bucket.length;
  return bucket[idx];
}

export async function getDailySunTip(userLocation: [number, number] | null): Promise<string> {
  // Rotera dagligen per location-bucket så två närliggande användare får samma tips
  // (möjliggör delning), men olika dagar = olika tips.
  const today = new Date().toISOString().slice(0, 10);
  const locKey = userLocation ? `${userLocation[0].toFixed(0)},${userLocation[1].toFixed(0)}` : 'se';
  const idx = hash(`${today}:${locKey}`) % DAILY_SUN_TIPS.length;
  return DAILY_SUN_TIPS[idx];
}
