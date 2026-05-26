import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import type { Place } from '../../types';

// Pannar kartan så markören inte hamnar bakom detail-panelen.
export const FlyToMarker = ({ place }: { place: Place | null }) => {
  const map = useMap();
  useEffect(() => {
    if (!place) return;
    const zoom = 14;
    const targetPoint = map.project([place.lat, place.lon], zoom);

    const isDesktop = window.innerWidth >= 1024;
    if (isDesktop) {
      targetPoint.x += 225;
    } else {
      targetPoint.y += window.innerHeight * 0.3;
    }

    const newCenter = map.unproject(targetPoint, zoom);
    map.flyTo(newCenter, zoom, { animate: true, duration: 1.5 });
  }, [place, map]);
  return null;
};

export const FitRouteBounds = ({ coords }: { coords: [number, number][] }) => {
  const map = useMap();
  useEffect(() => {
    if (coords && coords.length > 1) {
      map.fitBounds(coords, { padding: [60, 60], maxZoom: 8, animate: true, duration: 2.0 });
    }
  }, [coords, map]);
  return null;
};
