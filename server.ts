import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import db from "./db.ts";
import { GoogleGenAI, Type } from "@google/genai";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Initialize Gemini
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  // AI API Routes
  app.post("/api/ai/route", async (req, res) => {
    try {
      const { startLocation, preferences, category } = req.body;
      const travelType = category === 'Gästhamn' ? 'båtsemester' : (category === 'Ställplats' ? 'husbilsresa/ställplatser' : 'campingsemester');
      
      const result = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Du är Soljakten-AI. Planera en ${travelType} i Sverige med start i ${startLocation}. 
        Användaren föredrar: ${preferences}.
        
        DU SKA:
        1. Identifiera vilken region i Sverige som har bäst solchanser.
        2. Föreslå en slutdestination som passar för ${travelType}.
        3. Namnge 3-4 specifika kända stopp (platser/hamnar/campingar) längs ruten.
        4. Förklara kort varför solen troligen skiner där.
        
        Svara ENBART med JSON.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              destination: { type: Type.STRING },
              reason: { type: Type.STRING },
              sunScore: { type: Type.NUMBER, description: "Poäng från 1-10" },
              placesAlongWay: { 
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Lista på kända campingplatser eller städer längs rutt"
              }
            },
            required: ["destination", "reason", "sunScore", "placesAlongWay"]
          }
        }
      });
      res.json(JSON.parse(result.text));
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: "Failed to generate route." });
    }
  });

  app.post("/api/ai/tip", async (req, res) => {
    try {
      const { placeName, type, description } = req.body;
      const result = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Du är en expertguide för camping och båtliv i Sverige. 
        Ge ett kort (max 2 meningar) och inspirerande "pro-tip" för besökaren på ${placeName} (${type}). 
        Använd info: ${description}. 
        Svara på svenska. Börja direkt med tipset.`,
      });
      res.json({ text: result.text });
    } catch (e) {
      res.status(500).json({ error: "Failed to generate tip." });
    }
  });

  app.post("/api/ai/daily", async (req, res) => {
    try {
      const { userLocation } = req.body;
      const locationText = (userLocation && Array.isArray(userLocation)) ? `koordinaterna ${userLocation[0]}, ${userLocation[1]}` : "Sverige generellt";
      const prompt = `Du är en svensk app-assistent för soljägare. Ge ett inspirerande 'Dagens Sol-tips' (max 2 meningar) baserat på ${locationText}. Det ska handla om väder, en rekommenderad plats att besöka, utomhusaktivitet, eller något liknande passande. Formattera det trevligt.`;
      
      const result = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: { temperature: 0.7 }
      });
      res.json({ text: result.text });
    } catch (e) {
      res.status(500).json({ error: "Failed to generate daily tip." });
    }
  });

  // API Routes
  // Mocking the user's requested PHP structure via Node routes
  
  // Hämtar platser för kartan
  app.get("/php/filters.php", (req, res) => {
    try {
      const places = db.prepare("SELECT * FROM places").all();
      res.json(places);
    } catch (error) {
      res.status(500).json({ error: "Could not fetch places" });
    }
  });

  // Hämta lokala evenemang via Ticketmaster & Eventbrite
  app.get("/php/event_lookup.php", async (req, res) => {
    const { lat, lon } = req.query;
    if (!lat || !lon) return res.status(400).json({ error: "Missing coordinates" });

    const tmApiKey = "A1tbPxOPrfgB11O0XbkwVbM0mTWYCo5f";
    const ebToken = "7XTTM75CFZ3BNYRUHHV7";
    
    try {
      // 1. Ticketmaster Fetch with 2-second timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      
      const tmUrl = `https://app.ticketmaster.com/discovery/v2/events.json?apikey=${tmApiKey}&latlong=${lat},${lon}&radius=50&unit=km&sort=date,asc&size=5`;
      const tmRes = await fetch(tmUrl, { signal: controller.signal });
      clearTimeout(timeoutId);
      
      const tmData = await tmRes.json();
      
      const tmEvents = tmData._embedded?.events?.map((e: any) => ({
        name: e.name,
        date: e.dates.start.localDate,
        url: e.url,
        venue: e._embedded?.venues?.[0]?.name,
        source: 'Ticketmaster'
      })) || [];

      // 2. Eventbrite Fetch (Optional expansion)
      // Note: Eventbrite usually needs city or lat/lon in a specific way, 
      // focusing on Ticketmaster for now as it's more stable for lat/lon radius.
      
      res.json(tmEvents);
    } catch (error) {
      console.error("Event error:", error);
      res.json([]);
    }
  });

  // Auth & Favorites Endpoints
  app.post("/php/auth/register.php", (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Missing fields" });
    try {
      db.prepare("INSERT INTO users (username, password_hash) VALUES (?, ?)").run(username, password);
      const user = db.prepare("SELECT id, username FROM users WHERE username = ?").get(username);
      res.json({ success: true, user });
    } catch (e) {
      res.status(400).json({ error: "Username might be taken" });
    }
  });

  app.post("/php/auth/login.php", (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: "Missing fields" });
    const user = db.prepare("SELECT id, username FROM users WHERE username = ? AND password_hash = ?").get(username, password);
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    res.json({ success: true, user });
  });

  app.post("/php/auth/favorites.php", (req, res) => {
    const { userId, favorites, tags, notes, placeId } = req.body; 
    // This endpoint now handles both bulk sync and individual updates
    if (!userId) return res.status(400).json({ error: "Missing userId" });

    try {
      if (placeId !== undefined) {
        // Individual update for tags/notes
        db.prepare("UPDATE user_favorites SET tags = ?, notes = ? WHERE user_id = ? AND place_id = ?")
          .run(JSON.stringify(tags || []), notes || "", userId, placeId);
        return res.json({ success: true });
      }

      if (Array.isArray(favorites)) {
        // Bulk sync (legacy support for simple toggle)
        db.prepare("BEGIN TRANSACTION").run();
        const existing = db.prepare("SELECT place_id FROM user_favorites WHERE user_id = ?").all(userId) as any[];
        const existingIds = existing.map(r => r.place_id);

        const toAdd = favorites.filter(id => !existingIds.includes(id));
        const toRemove = existingIds.filter(id => !favorites.includes(id));

        const insert = db.prepare("INSERT INTO user_favorites (user_id, place_id) VALUES (?, ?)");
        for (const id of toAdd) insert.run(userId, id);

        const del = db.prepare("DELETE FROM user_favorites WHERE user_id = ? AND place_id = ?");
        for (const id of toRemove) del.run(userId, id);

        db.prepare("COMMIT").run();
        res.json({ success: true });
      } else {
        res.status(400).json({ error: "Missing favorites array or placeId" });
      }
    } catch (e) {
      if (db.inTransaction) db.prepare("ROLLBACK").run();
      res.status(500).json({ error: "Could not sync" });
    }
  });

  app.get("/php/auth/favorites.php", (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: "Missing userId" });
    try {
      const rows = db.prepare("SELECT * FROM user_favorites WHERE user_id = ?").all(userId) as any[];
      res.json({ 
        favorites: rows.map(r => r.place_id),
        details: rows.map(r => ({
          placeId: r.place_id,
          tags: JSON.parse(r.tags || "[]"),
          notes: r.notes || ""
        }))
      });
    } catch (e) {
      res.status(500).json({ error: "Could not fetch favorites" });
    }
  });

  app.post("/php/auth/routes.php", (req, res) => {
    const { userId, title, holidayType, routeData } = req.body;
    if (!userId || !routeData) return res.status(400).json({ error: "Missing required fields" });
    try {
      db.prepare("INSERT INTO user_routes (user_id, title, holiday_type, route_data) VALUES (?, ?, ?, ?)").run(
        userId, title || "Min Rutt", holidayType || "", typeof routeData === 'string' ? routeData : JSON.stringify(routeData)
      );
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Could not save route" });
    }
  });

  app.get("/php/auth/routes.php", (req, res) => {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: "Missing userId" });
    try {
      const routes = db.prepare("SELECT * FROM user_routes WHERE user_id = ? ORDER BY created_at DESC").all(userId) as any[];
      res.json(routes.map(r => ({ ...r, route_data: JSON.parse(r.route_data) })));
    } catch (e) {
      res.status(500).json({ error: "Failed to load routes" });
    }
  });

  app.get("/php/admin/dashboard.php", (req, res) => {
    try {
      const usersCount = (db.prepare("SELECT COUNT(*) as c FROM users").get() as any).c;
      const routesCount = (db.prepare("SELECT COUNT(*) as c FROM user_routes").get() as any).c;
      const favoritesCount = (db.prepare("SELECT COUNT(*) as c FROM user_favorites").get() as any).c;
      const users = db.prepare("SELECT id, username, created_at FROM users ORDER BY created_at DESC LIMIT 50").all();
      res.json({ stats: { users: usersCount, routes: routesCount, favorites: favoritesCount }, users });
    } catch (e) {
      res.status(500).json({ error: "Admin access failed" });
    }
  });

  // Future AI Route Planning
  app.post("/php/plan_trip.php", (req, res) => {
    // This will be handled on the frontend via Gemini in this environment, 
    // but we can provide a basic response here.
    res.json({ message: "Route planning ready" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
