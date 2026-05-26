import { describe, it, expect } from 'vitest';
import { getPlaceTip, getDailySunTip } from '../services/tips.ts';

describe('tips — kurerad bank', () => {
  it('returnerar samma tips för samma platsnamn (deterministiskt)', async () => {
    const a = await getPlaceTip('Smögens Hamn', 'Gästhamn', '');
    const b = await getPlaceTip('Smögens Hamn', 'Gästhamn', '');
    expect(a).toBe(b);
    expect(typeof a).toBe('string');
    expect(a.length).toBeGreaterThan(0);
  });

  it('case-okänsligt: SMÖGEN och smögen ger samma tips', async () => {
    const upper = await getPlaceTip('SMÖGEN', 'Gästhamn', '');
    const lower = await getPlaceTip('smögen', 'Gästhamn', '');
    expect(upper).toBe(lower);
  });

  it('väljer rätt bucket per kategori', async () => {
    const gasthamn = await getPlaceTip('Plats X', 'Gästhamn', '');
    const stallplats = await getPlaceTip('Plats X', 'Ställplats', '');
    const camping = await getPlaceTip('Plats X', 'Camping', '');
    // Buckets är olika listor — minst två av tre bör skilja sig åt
    const unique = new Set([gasthamn, stallplats, camping]);
    expect(unique.size).toBeGreaterThanOrEqual(2);
  });

  it('faller tillbaka till Annat-bucket vid okänd kategori', async () => {
    const tip = await getPlaceTip('Plats Y', 'Helikopterplatta', '');
    expect(typeof tip).toBe('string');
    expect(tip.length).toBeGreaterThan(0);
  });

  it('daily sun-tips är deterministiskt per dag + plats', async () => {
    const a = await getDailySunTip([57.7, 11.97]);
    const b = await getDailySunTip([57.7, 11.97]);
    expect(a).toBe(b);
  });

  it('daily sun-tips: null-location ger giltigt tips (default-bucket)', async () => {
    const tip = await getDailySunTip(null);
    expect(typeof tip).toBe('string');
    expect(tip.length).toBeGreaterThan(0);
  });

  it('närliggande koordinater (samma grad-bucket) ger samma daily-tips', async () => {
    // toFixed(0) rundar: 57.7→"58", 58.1→"58", 12.0→"12" → samma bucket
    const a = await getDailySunTip([57.7, 11.97]);
    const b = await getDailySunTip([58.1, 12.4]);
    expect(a).toBe(b);
  });
});
