import { api } from '../lib/api';

export interface FavoriteDetail {
  placeId: number;
  tags: string[];
  notes: string;
}

interface FavoritesResponse {
  favorites: number[];
  details: FavoriteDetail[];
}

export async function listFavorites(): Promise<FavoritesResponse> {
  return api<FavoritesResponse>('/api/favorites');
}

export async function upsertFavorite(placeId: number, tags?: string[], notes?: string): Promise<void> {
  await api('/api/favorites', {
    method: 'POST',
    body: JSON.stringify({ placeId, tags, notes }),
  });
}

export async function removeFavorite(placeId: number): Promise<void> {
  await api(`/api/favorites/${placeId}`, { method: 'DELETE' });
}

export async function syncFavorites(favorites: number[]): Promise<void> {
  await api('/api/favorites/sync', {
    method: 'POST',
    body: JSON.stringify({ favorites }),
  });
}
