import db from '../db/index.ts';
import { logger } from '../logger.ts';

// Open-Meteo daily endpoint: gratis, ingen nyckel, ingen kvotgräns för rimlig användning.
// https://open-meteo.com/en/docs
const OPEN_METEO_BASE = 'https://api.open-meteo.com/v1/forecast';
const FORECAST_DAYS = 5;

interface DailyForecast {
  // Totala solskenstimmar (sekunder enligt Open-Meteo, vi konverterar till h).
  sunshineHoursPerDay: number[];
  meanSunshineHours: number;
}

function cacheGet<T>(key: string): T | null {
  const row = db
    .prepare("SELECT response FROM ai_cache WHERE cache_key = ? AND expires_at > datetime('now')")
    .get(key) as { response: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.response) as T;
  } catch {
    return null;
  }
}

function cacheSet(key: string, value: unknown, ttlSeconds: number) {
  const expires = new Date(Date.now() + ttlSeconds * 1000).toISOString();
  db.prepare(
    `INSERT INTO ai_cache (cache_key, response, expires_at) VALUES (?, ?, ?)
     ON CONFLICT(cache_key) DO UPDATE SET response = excluded.response, expires_at = excluded.expires_at`,
  ).run(key, JSON.stringify(value), expires);
}

// Hämtar 5-dagars sunshine-prognos för en uppsättning koordinater.
// Open-Meteo stödjer batch via kommaseparerade lat/lon.
export async function fetchSunshineBatch(coords: Array<[number, number]>): Promise<DailyForecast[]> {
  if (coords.length === 0) return [];

  // Cache-nyckel per dag (sol-prognos uppdateras ~1-2 ggr/dygn).
  const today = new Date().toISOString().slice(0, 10);
  const coordKey = coords.map(([lat, lon]) => `${lat.toFixed(2)},${lon.toFixed(2)}`).join('|');
  const cacheKey = `sun:${today}:${coordKey}`;
  const cached = cacheGet<DailyForecast[]>(cacheKey);
  if (cached && cached.length === coords.length) return cached;

  const lats = coords.map((c) => c[0].toFixed(4)).join(',');
  const lons = coords.map((c) => c[1].toFixed(4)).join(',');
  const url = `${OPEN_METEO_BASE}?latitude=${lats}&longitude=${lons}&daily=sunshine_duration&timezone=Europe/Stockholm&forecast_days=${FORECAST_DAYS}`;

  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
    const data = (await res.json()) as unknown;

    // Single-coord respons är ett objekt; batch är en array. Normalisera.
    const list = Array.isArray(data) ? data : [data];

    const result: DailyForecast[] = list.map((entry: any) => {
      const seconds: number[] = entry?.daily?.sunshine_duration ?? [];
      const hours = seconds.map((s) => s / 3600);
      const mean = hours.length > 0 ? hours.reduce((a, b) => a + b, 0) / hours.length : 0;
      return { sunshineHoursPerDay: hours, meanSunshineHours: mean };
    });

    // 4h cache: prognoser uppdateras ofta men inte oftare än ~1/h, 4h är säkert.
    cacheSet(cacheKey, result, 60 * 60 * 4);
    return result;
  } catch (err) {
    logger.warn({ err, count: coords.length }, 'Open-Meteo-anrop misslyckades');
    // Fail-soft: returnera neutrala 6h/dag så ranking inte kraschar.
    return coords.map(() => ({ sunshineHoursPerDay: [], meanSunshineHours: 6 }));
  }
}
