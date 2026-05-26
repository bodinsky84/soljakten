import { Tent, Truck, Anchor, Info } from 'lucide-react';

export interface CategoryStyle {
  color: string;
  icon: any;
  fallback: string;
}

export const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  'Camping':    { color: '#f97316', icon: Tent,   fallback: '/fallback/camping.jpg' },
  'Ställplats': { color: '#34d399', icon: Truck,  fallback: '/fallback/stallplats.jpg' },
  'Gästhamn':   { color: '#0ea5e9', icon: Anchor, fallback: '/fallback/gasthamn.jpg' },
  'Annat':      { color: '#94a3b8', icon: Info,   fallback: '/fallback/camping.jpg' },
};
