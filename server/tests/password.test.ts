import { describe, expect, it } from 'vitest';

import { argon2PasswordHasher } from '../src/lib/password.js';

describe('argon2PasswordHasher', () => {
  it('genera un hash distinto del texto plano y lo verifica', async () => {
    const hash = await argon2PasswordHasher.hash('secreto123');

    expect(hash).not.toBe('secreto123');
    expect(hash).not.toContain('secreto123');
    expect(await argon2PasswordHasher.verify('secreto123', hash)).toBe(true);
    expect(await argon2PasswordHasher.verify('otra-clave', hash)).toBe(false);
  });
});
