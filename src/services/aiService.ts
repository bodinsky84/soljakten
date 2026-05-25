export interface RouteSuggestion {
  destination: string;
  reason: string;
  sunScore: number;
  placesAlongWay: string[];
}

export async function getRouteSuggestion(startLocation: string, preferences: string, category: string = "camping"): Promise<RouteSuggestion> {
  const cacheKey = `ai_route_${startLocation}_${preferences}_${category}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (!Array.isArray(parsed.placesAlongWay)) {
        parsed.placesAlongWay = Object.values(parsed.placesAlongWay || {});
        if (!Array.isArray(parsed.placesAlongWay)) parsed.placesAlongWay = [];
      }
      return parsed;
    } catch {
      localStorage.removeItem(cacheKey);
    }
  }

  try {
    const res = await fetch("/api/ai/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startLocation, preferences, category })
    });
    const parsed = await res.json();
    if (parsed.error) throw new Error(parsed.error);
    
    if (!Array.isArray(parsed.placesAlongWay)) {
      parsed.placesAlongWay = Object.values(parsed.placesAlongWay || {});
      if (!Array.isArray(parsed.placesAlongWay)) parsed.placesAlongWay = [];
    }
    localStorage.setItem(cacheKey, JSON.stringify(parsed));
    return parsed;
  } catch (e) {
    return {
      destination: "Okänd",
      reason: "Hittade tyvärr ingen bra rutt.",
      sunScore: 5,
      placesAlongWay: []
    };
  }
}

export async function getAiTip(placeName: string, type: string, description: string): Promise<string> {
  const cacheKey = `ai_tip_${placeName}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch("/api/ai/tip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ placeName, type, description })
    });
    const result = await res.json();
    if (result.error) throw new Error(result.error);
    
    localStorage.setItem(cacheKey, result.text);
    return result.text;
  } catch (e) {
    return "Njut av resan!";
  }
}

export async function getDailySunTip(userLocation: [number, number] | null): Promise<string> {
  const cacheKey = `ai_sun_tip_${new Date().toDateString()}_${userLocation ? userLocation.join(',') : 'none'}`;
  const cached = localStorage.getItem(cacheKey);
  if (cached) return cached;

  try {
    const res = await fetch("/api/ai/daily", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userLocation })
    });
    const result = await res.json();
    if (result.error) throw new Error(result.error);
    
    localStorage.setItem(cacheKey, result.text);
    return result.text;
  } catch (e) {
    return "Ett fel uppstod vid hämtning av dagens Sol-tips. Njut av dagen!";
  }
}
