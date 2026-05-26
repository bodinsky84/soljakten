import db from '../db/index.ts';
import { logger } from '../logger.ts';
import { HttpError } from '../middleware/errorHandler.ts';
import { SWEDISH_LOCATIONS, lookupLocation, distanceKm } from '../constants/locations.ts';
import { fetchSunshineBatch } from './sun.ts';
import { getPlaceTip, getDailySunTip } from './tips.ts';

export interface RouteSuggestion {
  destination: string;
  reason: string;
  sunScore: number; // 1-10
  placesAlongWay: string[];
}

const DAILY_LIMIT_PER_USER = 60;
const DAILY_LIMIT_PER_IP = 30;
const MIN_CANDIDATE_KM = 60;
const MAX_CANDIDATE_KM = 550;

// Re-exporteras så routes-lagret inte bryts av migrationen.
export { getPlaceTip, getDailySunTip };

export function pruneCache() {
  db.prepare("DELETE FROM ai_cache WHERE expires_at <= datetime('now')").run();
}

export function recordUsage(endpoint: string, userId: number | null, ip: string | null) {
  db.prepare('INSERT INTO ai_usage (user_id, endpoint, ip) VALUES (?, ?, ?)').run(userId, endpoint, ip);
}

export function checkQuota(userId: number | null, ip: string | null) {
  if (userId) {
    const c = (db
      .prepare("SELECT COUNT(*) AS c FROM ai_usage WHERE user_id = ? AND created_at > datetime('now', '-1 day')")
      .get(userId) as { c: number }).c;
    if (c >= DAILY_LIMIT_PER_USER) throw new HttpError(429, 'Daglig kvot uppnådd. Försök imorgon.');
  } else if (ip) {
    const c = (db
      .prepare(
        "SELECT COUNT(*) AS c FROM ai_usage WHERE ip = ? AND user_id IS NULL AND created_at > datetime('now', '-1 day')",
      )
      .get(ip) as { c: number }).c;
    if (c >= DAILY_LIMIT_PER_IP) throw new HttpError(429, 'Daglig kvot uppnådd. Logga in för fler anrop.');
  }
}

interface DbPlace {
  name: string;
  lat: number;
  lon: number;
  type: string;
}

export function categoryFilter(category: string): string {
  // Mappa klient-kategori → DB-type. Default = camping.
  const c = category.toLowerCase();
  if (c.includes('gästhamn') || c === 'gasthamn') return 'Gästhamn';
  if (c.includes('ställplats') || c === 'stallplats') return 'Ställplats';
  return 'Camping';
}

export function sunScore1to10(meanHours: number): number {
  // 0h → 1, 12h+ → 10. Linjär mappning.
  const score = Math.round((meanHours / 12) * 10);
  return Math.max(1, Math.min(10, score));
}

export function pickReason(dest: string, hours: number, type: string): string {
  const h = hours.toFixed(1);
  const rounded = Math.round(hours);
  if (rounded >= 9) return `${dest} ligger i solbältet just nu — prognosen visar ${h}h solsken per dag de kommande dagarna, perfekt för ${type.toLowerCase()}.`;
  if (rounded >= 7) return `Vädret pekar på fina ${h}h sol per dag i ${dest}. Bra läge för ${type.toLowerCase()} utan att resa orimligt långt.`;
  if (rounded >= 5) return `${dest} ger jämn ${h}h sol per dag — solid trygg destination för ${type.toLowerCase()}.`;
  return `${dest} har ${h}h sol per dag i prognosen. Inte rekord, men bättre än de flesta alternativen härifrån.`;
}

export async function getRouteSuggestion(
  startLocation: string,
  _preferences: string,
  category: string,
): Promise<RouteSuggestion> {
  const start = lookupLocation(startLocation);
  if (!start) {
    throw new HttpError(400, `Okänd startort: "${startLocation}". Försök med en större svensk stad.`);
  }

  // 1) Generera kandidat-destinationer: alla orter inom rimligt avstånd.
  const candidates = Object.entries(SWEDISH_LOCATIONS)
    .filter(([key], idx, arr) => arr.findIndex(([k2]) => SWEDISH_LOCATIONS[k2][0] === SWEDISH_LOCATIONS[key][0]) === idx)
    .map(([name, coord]) => ({ name, coord, km: distanceKm(start, coord) }))
    .filter((c) => c.km >= MIN_CANDIDATE_KM && c.km <= MAX_CANDIDATE_KM)
    .slice(0, 20);

  if (candidates.length === 0) {
    throw new HttpError(404, 'Hittade inga lämpliga destinationer inom körbart avstånd.');
  }

  // 2) Ranka via Open-Meteo sunshine_duration.
  const forecasts = await fetchSunshineBatch(candidates.map((c) => c.coord));
  const ranked = candidates
    .map((c, i) => ({ ...c, sun: forecasts[i]?.meanSunshineHours ?? 0 }))
    .sort((a, b) => b.sun - a.sun);

  const top = ranked[0];

  // 3) Plocka 3 platser från DB nära destinationen, matchande kategori.
  const dbType = categoryFilter(category);
  const places = db
    .prepare('SELECT name, lat, lon, type FROM places WHERE type = ?')
    .all(dbType) as DbPlace[];

  const stops = places
    .map((p) => ({ ...p, km: distanceKm(top.coord, [p.lat, p.lon]) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 3)
    .map((p) => p.name);

  const destName = top.name.charAt(0).toUpperCase() + top.name.slice(1);
  const result: RouteSuggestion = {
    destination: destName,
    reason: pickReason(destName, top.sun, dbType),
    sunScore: sunScore1to10(top.sun),
    placesAlongWay: stops,
  };

  logger.debug({ start: startLocation, dest: destName, sun: top.sun.toFixed(1) }, 'Route-suggestion');
  return result;
}

setInterval(pruneCache, 60 * 60 * 1000).unref?.();
