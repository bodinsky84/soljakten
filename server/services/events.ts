import { config } from '../config.ts';
import { logger } from '../logger.ts';

export interface EventItem {
  name: string;
  date: string;
  url: string;
  venue?: string;
  source: string;
}

export async function getNearbyEvents(lat: number, lon: number): Promise<EventItem[]> {
  if (!config.TICKETMASTER_API_KEY) {
    logger.debug('TICKETMASTER_API_KEY saknas — events-endpoint returnerar tom lista.');
    return [];
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);

  try {
    const url = new URL('https://app.ticketmaster.com/discovery/v2/events.json');
    url.searchParams.set('apikey', config.TICKETMASTER_API_KEY);
    url.searchParams.set('latlong', `${lat},${lon}`);
    url.searchParams.set('radius', '50');
    url.searchParams.set('unit', 'km');
    url.searchParams.set('sort', 'date,asc');
    url.searchParams.set('size', '5');

    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      logger.warn({ status: res.status }, 'Ticketmaster svarade med fel');
      return [];
    }
    const data = (await res.json()) as any;
    return (data._embedded?.events ?? []).map((e: any) => ({
      name: e.name,
      date: e.dates?.start?.localDate ?? '',
      url: e.url,
      venue: e._embedded?.venues?.[0]?.name,
      source: 'Ticketmaster',
    }));
  } catch (err) {
    logger.warn({ err }, 'Event-fetch misslyckades');
    return [];
  } finally {
    clearTimeout(timeout);
  }
}
