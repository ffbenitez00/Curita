import { faker } from '@faker-js/faker';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { AuthService } from '../src/modules/auth/auth.service.js';

function buildService(overrides: Partial<AuthService> = {}): AuthService {
  return {
    signUp: vi.fn(),
    checkDocumento: vi.fn(),
    checkEmail: vi.fn(),
    ...overrides,
  };
}

function nombreValido(generate: () => string): string {
  const value = generate()
    .replace(/[^\p{L} ]/gu, '')
    .trim();
  return value.length > 0 ? value : 'Ana';
}

function buildPayload() {
  return {
    nombre: nombreValido(() => faker.person.firstName()),
    apellido: nombreValido(() => faker.person.lastName()),
    numeroDocumento: faker.string.numeric(8),
    fechaNacimiento: '1990-05-14',
    sexo: 'Femenino',
    telefono: '+54 11 5555 1234',
    domicilio: faker.location.streetAddress(),
    email: faker.internet.email().toLowerCase(),
    password: 'secreto123',
    passwordConfirmation: 'secreto123',
  };
}

describe('POST /auth/sign-up', () => {
  it('responde 201 con los datos públicos', async () => {
    const signUp = vi.fn().mockResolvedValue({
      id: 'usuario-1',
      personaId: 'persona-1',
      nombre: 'Ana',
      apellido: 'Pérez',
      numeroDocumento: 30123456,
      email: 'ana@example.com',
    });
    const app = createApp({ authService: buildService({ signUp }) });

    const response = await request(app)
      .post('/auth/sign-up')
      .send(buildPayload());

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 'usuario-1',
      personaId: 'persona-1',
      nombre: 'Ana',
      apellido: 'Pérez',
      numeroDocumento: 30123456,
      email: 'ana@example.com',
    });
    expect(JSON.stringify(response.body)).not.toContain('password');
    expect(signUp).toHaveBeenCalledOnce();
  });

  it('pasa al service los datos saneados por el middleware', async () => {
    const signUp = vi.fn().mockResolvedValue({
      id: 'usuario-1',
      personaId: 'persona-1',
      nombre: 'Ana',
      apellido: 'Pérez',
      numeroDocumento: 30123456,
      email: 'ana@example.com',
    });
    const app = createApp({ authService: buildService({ signUp }) });

    await request(app)
      .post('/auth/sign-up')
      .send({
        ...buildPayload(),
        numeroDocumento: '30123456',
        email: '  ANA@Example.COM  ',
      });

    expect(signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        numeroDocumento: 30123456,
        email: 'ana@example.com',
      }),
    );
  });

  it('responde 400 con el detalle por campo cuando el body es inválido', async () => {
    const app = createApp({ authService: buildService() });

    const response = await request(app)
      .post('/auth/sign-up')
      .send({
        ...buildPayload(),
        email: 'no-es-email',
        passwordConfirmation: 'distinta',
      });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const fields = response.body.error.details.map(
      (d: { field: string }) => d.field,
    );
    expect(fields).toEqual(
      expect.arrayContaining(['email', 'passwordConfirmation']),
    );
  });

  it('propaga el 409 del service', async () => {
    const signUp = vi
      .fn()
      .mockRejectedValue(
        new AppError(
          409,
          'EMAIL_ALREADY_REGISTERED',
          'El correo electrónico ya se encuentra registrado.',
        ),
      );
    const app = createApp({ authService: buildService({ signUp }) });

    const response = await request(app)
      .post('/auth/sign-up')
      .send(buildPayload());

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
  });
});

describe('POST /auth/availability', () => {
  it('informa que el documento está disponible', async () => {
    const checkDocumento = vi.fn().mockResolvedValue({ disponible: true });
    const app = createApp({ authService: buildService({ checkDocumento }) });

    const response = await request(app)
      .post('/auth/availability')
      .send({ numeroDocumento: '30123456' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ numeroDocumentoDisponible: true });
    expect(checkDocumento).toHaveBeenCalledWith(30123456);
  });

  it('informa que el email ya está registrado, normalizado', async () => {
    const checkEmail = vi.fn().mockResolvedValue({ disponible: false });
    const app = createApp({ authService: buildService({ checkEmail }) });

    const response = await request(app)
      .post('/auth/availability')
      .send({ email: '  Ana@Example.COM  ' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ emailDisponible: false });
    expect(checkEmail).toHaveBeenCalledWith('ana@example.com');
  });

  it('verifica ambos campos cuando se envían juntos', async () => {
    const checkDocumento = vi.fn().mockResolvedValue({ disponible: true });
    const checkEmail = vi.fn().mockResolvedValue({ disponible: false });
    const app = createApp({
      authService: buildService({ checkDocumento, checkEmail }),
    });

    const response = await request(app)
      .post('/auth/availability')
      .send({ numeroDocumento: '30123456', email: 'ana@example.com' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      numeroDocumentoDisponible: true,
      emailDisponible: false,
    });
  });

  it('responde 400 cuando no se envía ningún dato', async () => {
    const app = createApp({ authService: buildService() });

    const response = await request(app).post('/auth/availability').send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
