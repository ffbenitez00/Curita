import { describe, expect, it } from 'vitest';

import { signInSchema } from '../src/modules/auth/auth.schemas.js';

describe('signInSchema', () => {
  it('normaliza el email a minúsculas y acepta credenciales válidas', () => {
    const result = signInSchema.safeParse({
      email: '  Ana@Example.COM  ',
      password: 'secreto123',
    });

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      email: 'ana@example.com',
      password: 'secreto123',
    });
  });

  it('rechaza un email vacío', () => {
    const result = signInSchema.safeParse({
      email: '',
      password: 'secreto123',
    });
    expect(result.success).toBe(false);
  });

  it('rechaza una contraseña vacía', () => {
    const result = signInSchema.safeParse({
      email: 'ana@example.com',
      password: '',
    });
    expect(result.success).toBe(false);
  });
});
