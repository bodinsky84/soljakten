import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword } from '../auth/password.ts';

describe('password', () => {
  it('producerar olika hash för samma lösenord (salt)', async () => {
    const a = await hashPassword('hemligt-123');
    const b = await hashPassword('hemligt-123');
    expect(a).not.toBe(b);
  });

  it('verifierar korrekt lösenord', async () => {
    const hash = await hashPassword('rätt-lösenord');
    expect(await verifyPassword('rätt-lösenord', hash)).toBe(true);
  });

  it('avvisar felaktigt lösenord', async () => {
    const hash = await hashPassword('rätt-lösenord');
    expect(await verifyPassword('fel-lösenord', hash)).toBe(false);
  });

  it('returnerar false vid tom hash (t.ex. Google-only user)', async () => {
    expect(await verifyPassword('vad-som-helst', '')).toBe(false);
  });
});
