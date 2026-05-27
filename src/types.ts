// Domain-types delade mellan App, komponenter och services.
import type { AuthUser } from './lib/api';

export interface Place {
  id: number;
  name: string;
  lat: number;
  lon: number;
  type: string;
  description: string;
  website?: string;
  phone?: string;
  image_url?: string;
  image_urls?: string; // JSON
  pets_allowed: number;
  has_electricity?: number;
  has_water?: number;
  has_shower?: number;
  has_wifi?: number;
  has_latrine?: number;
  has_grill?: number;
  has_playground?: number;
  is_accessible?: number;
  avg_rating?: number;
  rating_count?: number;
}

export interface Review {
  id: number;
  rating: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
  user_id: number;
  username: string | null;
  display_name: string | null;
}

export interface FavoriteDetail {
  placeId: number;
  tags: string[];
  notes: string;
}

export interface Weather {
  temp: number;
  wind: number;
  condition?: string;
  daily?: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    weathercode: number[];
    sunrise?: string[];
    sunset?: string[];
  };
}

export interface Event {
  name: string;
  date: string;
  url: string;
  venue?: string;
}

export type User = AuthUser;

export interface GooglePlaceData {
  rating?: number;
  userRatingCount?: number;
  image_urls?: string[];
  realName?: string;
}
