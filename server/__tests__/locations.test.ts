import { describe, it, expect } from 'vitest';
import { lookupLocation, distanceKm, SWEDISH_LOCATIONS } from '../constants/locations.ts';

describe('locations — geokod-bank', () => {
  it('hittar Stockholm via lowercase + bevarade å/ä/ö', () => {
    const sthlm = lookupLocation('Stockholm');
    expect(sthlm).toEqual([59.3293, 18.0686]);
  });

  it('returnerar null för okänd ort', () => {
    expect(lookupLocation('Atlantis')).toBeNull();
  });

  it('trimmar whitespace', () => {
    expect(lookupLocation('  Göteborg  ')).toEqual(SWEDISH_LOCATIONS['göteborg']);
  });

  it('stöder både å/ä/ö-form och ASCII-fallback', () => {
    expect(lookupLocation('göteborg')).toEqual(lookupLocation('goteborg'));
    expect(lookupLocation('malmö')).toEqual(lookupLocation('malmo'));
  });

  it('distanceKm Stockholm→Göteborg ligger inom rimligt intervall (~400 km)', () => {
    const sthlm = lookupLocation('Stockholm')!;
    const gbg = lookupLocation('Göteborg')!;
    const km = distanceKm(sthlm, gbg);
    expect(km).toBeGreaterThan(380);
    expect(km).toBeLessThan(420);
  });

  it('distanceKm är symmetrisk', () => {
    const a: [number, number] = [59.3293, 18.0686];
    const b: [number, number] = [57.7089, 11.9746];
    expect(distanceKm(a, b)).toBeCloseTo(distanceKm(b, a), 5);
  });

  it('distanceKm till samma koordinat är 0', () => {
    const a: [number, number] = [59.3293, 18.0686];
    expect(distanceKm(a, a)).toBeCloseTo(0, 5);
  });
});
