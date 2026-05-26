import { describe, it, expect } from 'vitest';
import { signToken, verifyToken } from '../auth/jwt.ts';

describe('jwt', () => {
  it('signerar och verifierar en token i en roundtrip', async () => {
    const token = await signToken({ sub: '42', email: 'a@b.se', isAdmin: false });
    expect(typeof token).toBe('string');
    expect(token.split('.').length).toBe(3);

    const payload = await verifyToken(token);
    expect(payload.sub).toBe('42');
    expect(payload.email).toBe('a@b.se');
    expect(payload.isAdmin).toBe(false);
  });

  it('bevarar isAdmin-claim', async () => {
    const token = await signToken({ sub: '1', isAdmin: true });
    const payload = await verifyToken(token);
    expect(payload.isAdmin).toBe(true);
  });

  it('avvisar manipulerad token', async () => {
    const token = await signToken({ sub: '1', isAdmin: false });
    const tampered = token.slice(0, -4) + 'AAAA';
    await expect(verifyToken(tampered)).rejects.toThrow();
  });

  it('avvisar uppenbart trasig token', async () => {
    await expect(verifyToken('not.a.token')).rejects.toThrow();
  });
});
