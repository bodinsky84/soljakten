import { api } from '../lib/api';

export interface EventItem {
  name: string;
  date: string;
  url: string;
  venue?: string;
  source: string;
}

export async function getNearbyEvents(lat: number, lon: number): Promise<EventItem[]> {
  const { events } = await api<{ events: EventItem[] }>(`/api/events?lat=${lat}&lon=${lon}`, { auth: false });
  return events ?? [];
}

export async function listPlaces(): Promise<any[]> {
  return api<any[]>('/api/places', { auth: false });
}
