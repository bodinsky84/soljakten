import { api } from '../lib/api';

export interface RouteSuggestion {
  destination: string;
  reason: string;
  sunScore: number;
  placesAlongWay: string[];
}

function normalizePlacesArray<T extends { placesAlongWay?: any }>(parsed: T): T {
  if (!Array.isArray(parsed.placesAlongWay)) {
    parsed.placesAlongWay = Object.values(parsed.placesAlongWay || {});
    if (!Array.isArray(parsed.placesAlongWay)) parsed.placesAlongWay = [];
  }
  return parsed;
}

export async function getRouteSuggestion(startLocation: string, preferences: string, category: string = 'camping'): Promise<RouteSuggestion> {
  const cacheKey = `ai_route_${startLocation}_${preferences}_${category}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    try { return normalizePlacesArray(JSON.parse(cached)); }
    catch { localStorage.removeItem(cacheKey); }
  }

  try {
    const parsed = await api<RouteSuggestion>('/api/ai/route', {
      method: 'POST',
      body: JSON.stringify({ startLocation, preferences, category }),
    });
    const normalized = normalizePlacesArray(parsed);
    localStorage.setItem(cacheKey, JSON.stringify(normalized));
    return normalized;
  } catch {
    return { destination: 'Okänd', reason: 'Hittade tyvärr ingen bra rutt.', sunScore: 5, placesAlongWay: [] };
  }
}

export async function getAiTip(placeName: string, type: string, description: string): Promise<string> {
  const cacheKey = `ai_tip_${placeName}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) return cached;

  try {
    const result = await api<{ text: string }>('/api/ai/tip', {
      method: 'POST',
      body: JSON.stringify({ placeName, type, description }),
    });
    localStorage.setItem(cacheKey, result.text);
    return result.text;
  } catch {
    return 'Njut av resan!';
  }
}

export async function getDailySunTip(userLocation: [number, number] | null): Promise<string> {
  const cacheKey = `ai_sun_tip_${new Date().toDateString()}_${userLocation ? userLocation.join(',') : 'none'}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) return cached;

  try {
    const result = await api<{ text: string }>('/api/ai/daily', {
      method: 'POST',
      body: JSON.stringify({ userLocation }),
    });
    localStorage.setItem(cacheKey, result.text);
    return result.text;
  } catch {
    return 'Ett fel uppstod vid hämtning av dagens Sol-tips. Njut av dagen!';
  }
}
