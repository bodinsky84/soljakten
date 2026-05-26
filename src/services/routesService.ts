import { api } from '../lib/api';

export interface SavedRoute {
  id: number;
  title: string;
  holiday_type: string;
  route_data: any;
  created_at: string;
}

export async function listRoutes(): Promise<SavedRoute[]> {
  return api<SavedRoute[]>('/api/routes');
}

export async function saveRoute(title: string, holidayType: string, routeData: any): Promise<void> {
  await api('/api/routes', {
    method: 'POST',
    body: JSON.stringify({ title, holidayType, routeData }),
  });
}

export async function deleteRoute(id: number): Promise<void> {
  await api(`/api/routes/${id}`, { method: 'DELETE' });
}
