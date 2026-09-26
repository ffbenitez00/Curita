import { describe, expect, it, vi } from 'vitest';

import { createTokenService, durationToSeconds } from '../src/lib/jwt.js';

const secret = 'secreto-de-prueba';

describe('durationToSeconds', () => {
  it('convierte horas, minutos y segundos a segundos', () => {
    expect(durationToSeconds('8h')).toBe(28800);
    expect(durationToSeconds('30m')).toBe(1800);
    expect(durationToSeconds('45s')).toBe(45);
  });

  it('rechaza un valor inválido en lugar de devolver NaN', () => {
    expect(() => durationToSeconds('ocho horas')).toThrow(
      /JWT_EXPIRES_IN inválido/,
    );
    expect(() => durationToSeconds('')).toThrow();
  });
});

describe('createTokenService', () => {
  it('firma y verifica un token con el subject', async () => {
    const service = createTokenService({ secret, expiresIn: '8h' });

    const token = await service.sign({ sub: 'usuario-1' });

    expect(token.split('.')).toHaveLength(3);
    await expect(service.verify(token)).resolves.toEqual({ sub: 'usuario-1' });
  });

  it('rechaza un token con firma inválida', async () => {
    const service = createTokenService({ secret, expiresIn: '8h' });
    const otro = createTokenService({
      secret: 'otro-secreto',
      expiresIn: '8h',
    });

    const token = await otro.sign({ sub: 'usuario-1' });

    await expect(service.verify(token)).rejects.toThrow();
  });

  it('rechaza un token expirado', async () => {
    const service = createTokenService({ secret, expiresIn: '1s' });
    const token = await service.sign({ sub: 'usuario-1' });

    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 10_000);
    await expect(service.verify(token)).rejects.toThrow();
    vi.useRealTimers();
  });
});
