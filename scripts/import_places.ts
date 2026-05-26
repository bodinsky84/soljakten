import db from './db.ts';

async function fetchFromOverpass() {
  console.log("Hämtar data från Overpass API (Sverige camping/ställplatser)...");
  
  const query = `
    [out:json][timeout:90];
    area["ISO3166-1"="SE"][admin_level=2]->.searchArea;
    (
      nwr["tourism"~"camp_site|caravan_site"](area.searchArea);
      nwr["amenity"~"caravan_site|motorhome_stopover"](area.searchArea);
      nwr["leisure"="marina"](area.searchArea);
      nwr["marina"="guest"](area.searchArea);
    );
    out center;
  `;

  const url = "https://overpass-api.de/api/interpreter";

  try {
    const response = await fetch(url, {
      method: "POST",
      body: "data=" + encodeURIComponent(query),
      headers: {
        "User-Agent": "SoljaktenApp/1.2",
        "Content-Type": "application/x-www-form-urlencoded"
      }
    });
    
    if (!response.ok) {
      const text = await response.text();
      throw new Error(`Overpass error ${response.status}: ${text}`);
    }
    
    const data = await response.json();
    return data.elements;
  } catch (error) {
    console.error("Fel vid hämtning:", error);
    return [];
  }
}

async function run() {
  const elements = await fetchFromOverpass();
  console.log(`Hittade ${elements.length} element.`);

  const insert = db.prepare(`
    INSERT INTO places (name, lat, lon, type, description, website, phone, image_url, pets_allowed, has_electricity, has_water, has_shower, has_wifi, has_latrine, has_grill, has_playground, is_accessible, source)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const deleteOld = db.prepare("DELETE FROM places WHERE source = 'OpenStreetMap'");
  deleteOld.run();

  let count = 0;
  const transaction = db.transaction((items) => {
    for (const item of items) {
      const tags = item.tags || {};
      
      const lat = item.lat || item.center?.lat;
      const lon = item.lon || item.center?.lon;
      
      if (!lat || !lon) continue;

      let type = 'Annat';
      if (tags.tourism === 'camp_site') type = 'Camping';
      else if (tags.tourism === 'caravan_site' || tags.amenity === 'caravan_site' || tags.amenity === 'motorhome_stopover') type = 'Ställplats';
      else if (tags.leisure === 'marina' || tags.marina === 'guest' || tags.marina === 'yes') type = 'Gästhamn';

      // Fallback name if missing
      const name = tags.name || tags.operator || `${type} (Namn saknas)`;
      
      const description = tags.description || tags.note || `Välkommen till ${name} i Sverige. Här kan du njuta av naturen och närheten till vatten.`;
      const website = tags.website || tags['contact:website'] || tags['url'] || null;
      const phone = tags.phone || tags['contact:phone'] || null;
      const pets_allowed = (tags.dogs === 'no' || tags.pets === 'no') ? 0 : 1; 

      // Facilities
      const has_electricity = (tags.power_supply === 'yes' || tags.electricity === 'yes' || tags['ext:electricity'] === 'yes' || tags['caravan_site:electricity'] === 'yes') ? 1 : 0;
      const has_water = (tags.drinking_water === 'yes' || tags.water === 'yes' || tags['caravan_site:water'] === 'yes') ? 1 : 0;
      const has_shower = (tags.shower === 'yes' || tags.showers === 'yes' || tags['caravan_site:shower'] === 'yes') ? 1 : 0;
      const has_wifi = (tags.wifi === 'yes' || tags.internet_access === 'wlan') ? 1 : 0;
      
      const has_latrine = (tags.sanitary_dump_station === 'yes' || tags['caravan_site:sanitary_dump_station'] === 'yes' || tags.disposal === 'yes') ? 1 : 0;
      const has_grill = (tags.bbq === 'yes' || tags.fireplace === 'yes') ? 1 : 0;
      const has_playground = (tags.playground === 'yes') ? 1 : 0;
      const is_accessible = (tags.wheelchair === 'yes') ? 1 : 0;

      // Image Extraction - Improved fallback to reliable CDN
      let image_url = tags.image || tags['contact:image'] || null;
      if (!image_url) {
        // Use a persistent Unsplash keyword search that works well for travel apps
        image_url = `https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&q=80&w=800&sig=${Math.floor(Math.random() * 1000)}`;
      }

      insert.run(name, lat, lon, type, description, website, phone, image_url, pets_allowed, has_electricity, has_water, has_shower, has_wifi, has_latrine, has_grill, has_playground, is_accessible, 'OpenStreetMap');
      count++;
    }
  });

  transaction(elements);
  console.log(`Import klar! Lade till ${count} platser.`);
}

run();
