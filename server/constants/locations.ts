// Geokod-bank för svenska orter (server-side kopia av src/constants/locations.ts).
// Hålls i sync manuellt; om vi tar in en monorepo-config kan båda dela samma source.
export const SWEDISH_LOCATIONS: Record<string, [number, number]> = {
  stockholm: [59.3293, 18.0686],
  göteborg: [57.7089, 11.9746],
  goteborg: [57.7089, 11.9746],
  malmö: [55.605, 13.0038],
  malmo: [55.605, 13.0038],
  uppsala: [59.8586, 17.6389],
  västerås: [59.6099, 16.5448],
  vasteras: [59.6099, 16.5448],
  örebro: [59.2753, 15.2134],
  orebro: [59.2753, 15.2134],
  linköping: [58.4108, 15.6214],
  linkoping: [58.4108, 15.6214],
  helsingborg: [56.0465, 12.6945],
  jönköping: [57.7826, 14.1618],
  jonkoping: [57.7826, 14.1618],
  norrköping: [58.5877, 16.188],
  norrkoping: [58.5877, 16.188],
  gävle: [60.6749, 17.1413],
  gavle: [60.6749, 17.1413],
  umeå: [63.8258, 20.263],
  umea: [63.8258, 20.263],
  luleå: [65.5848, 22.1567],
  lulea: [65.5848, 22.1567],
  karlskrona: [56.1612, 15.5869],
  karlstad: [59.3793, 13.5036],
  halmstad: [56.6744, 12.8578],
  visby: [57.6348, 18.2948],
  kalmar: [56.6634, 16.3568],
  borgholm: [56.879, 16.654],
  ystad: [55.4295, 13.82],
  trosa: [58.8978, 17.5501],
  mora: [61.0049, 14.5373],
  falun: [60.6031, 15.6254],
  sundsvall: [62.3908, 17.3069],
  östersund: [63.1767, 14.6361],
  ostersund: [63.1767, 14.6361],
  kiruna: [67.8558, 20.2253],
  piteå: [65.3172, 21.4794],
  pitea: [65.3172, 21.4794],
  stromstad: [58.9384, 11.1714],
  strömstad: [58.9384, 11.1714],
  marstrand: [57.8858, 11.5837],
  sandhamn: [59.2889, 18.9142],
  smögen: [58.3541, 11.2269],
  smogen: [58.3541, 11.2269],
  bua: [57.2405, 12.113],
  gränna: [58.0255, 14.4622],
  granna: [58.0255, 14.4622],
  landskrona: [55.8708, 12.8302],
  stegeborg: [58.4411, 16.5983],
  kolmården: [58.6475, 16.4447],
  kolmarden: [58.6475, 16.4447],
  böda: [57.2796, 17.0483],
  boda: [57.2796, 17.0483],
  leksand: [60.742, 14.992],
  kneippbyn: [57.6083, 18.2394],
  åre: [63.3934, 13.0673],
  are: [63.3934, 13.0673],
};

// Normalisera lookup: lowercase + bevara å/ä/ö (klienten skickar dem som de är).
export function lookupLocation(name: string): [number, number] | null {
  const key = name.trim().toLowerCase();
  return SWEDISH_LOCATIONS[key] ?? null;
}

// Haversine — avstånd i km mellan två koordinater.
export function distanceKm(a: [number, number], b: [number, number]): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLon = toRad(b[1] - a[1]);
  const lat1 = toRad(a[0]);
  const lat2 = toRad(b[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
