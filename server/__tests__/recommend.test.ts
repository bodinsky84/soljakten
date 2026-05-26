import { describe, it, expect } from 'vitest';
import { sunScore1to10, categoryFilter, pickReason } from '../services/recommend.ts';

describe('recommend — sunScore1to10', () => {
  it('0 timmar → 1 (min clamp)', () => {
    expect(sunScore1to10(0)).toBe(1);
  });

  it('6 timmar → ~5', () => {
    expect(sunScore1to10(6)).toBe(5);
  });

  it('12 timmar → 10 (max clamp)', () => {
    expect(sunScore1to10(12)).toBe(10);
  });

  it('över 12h clampas till 10', () => {
    expect(sunScore1to10(50)).toBe(10);
  });

  it('negativt värde clampas till 1', () => {
    expect(sunScore1to10(-5)).toBe(1);
  });
});

describe('recommend — categoryFilter', () => {
  it('Gästhamn → Gästhamn', () => {
    expect(categoryFilter('Gästhamn')).toBe('Gästhamn');
  });

  it('gasthamn (ASCII) → Gästhamn', () => {
    expect(categoryFilter('gasthamn')).toBe('Gästhamn');
  });

  it('Ställplats → Ställplats', () => {
    expect(categoryFilter('Ställplats')).toBe('Ställplats');
  });

  it('stallplats (ASCII) → Ställplats', () => {
    expect(categoryFilter('stallplats')).toBe('Ställplats');
  });

  it('okänd kategori → Camping (default)', () => {
    expect(categoryFilter('Tält-i-skogen')).toBe('Camping');
    expect(categoryFilter('')).toBe('Camping');
  });
});

describe('recommend — pickReason', () => {
  it('hög sol (≥9h) ger solbälte-formulering', () => {
    const r = pickReason('Visby', 10, 'Camping');
    expect(r).toMatch(/Visby/);
    expect(r).toMatch(/solbältet|sol/i);
  });

  it('måttlig sol (5–7h) nämner timantal', () => {
    const r = pickReason('Karlstad', 6.2, 'Camping');
    expect(r).toMatch(/Karlstad/);
    expect(r).toMatch(/6\.2/);
  });

  it('låg sol (<5h) får ödmjuk formulering', () => {
    const r = pickReason('Kiruna', 3.5, 'Camping');
    expect(r).toMatch(/Kiruna/);
    expect(r).toMatch(/3\.5/);
  });

  it('typ inkluderas alltid i lowercase', () => {
    const r = pickReason('Smögen', 8.5, 'Gästhamn');
    expect(r).toMatch(/gästhamn/);
  });
});
