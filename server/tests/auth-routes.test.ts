import { faker } from '@faker-js/faker';
import express from 'express';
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
    signIn: vi.fn(),
    agregarPaciente: vi.fn(),
    getSession: vi.fn(),
    cambiarPassword: vi.fn(),
    actualizarPerfil: vi.fn(),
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
    const checkDocumento = vi
      .fn()
      .mockResolvedValue({ estado: 'disponible', verificable: false });
    const app = createApp({ authService: buildService({ checkDocumento }) });

    const response = await request(app)
      .post('/auth/availability')
      .send({ numeroDocumento: '30123456' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      numeroDocumentoDisponible: true,
      estadoDocumento: 'disponible',
      verificable: false,
    });
    expect(checkDocumento).toHaveBeenCalledWith(30123456, undefined);
  });

  it('devuelve el prefill verificado de una ficha sin cuenta', async () => {
    const checkDocumento = vi.fn().mockResolvedValue({
      estado: 'registrable',
      verificable: true,
      prefill: {
        nombre: 'Ana',
        apellido: 'Pérez',
        fechaNacimiento: '1990-05-14',
        sexo: 'Femenino',
        telefono: '+54 11 5555 1234',
        domicilio: 'Av. Siempre Viva 742',
        email: 'ana@example.com',
      },
    });
    const app = createApp({ authService: buildService({ checkDocumento }) });

    const response = await request(app).post('/auth/availability').send({
      numeroDocumento: '30123456',
      fechaNacimiento: '1990-05-14',
    });

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      numeroDocumentoDisponible: false,
      estadoDocumento: 'registrable',
      verificable: true,
      prefill: { nombre: 'Ana', apellido: 'Pérez' },
    });
    expect(checkDocumento).toHaveBeenCalledWith(30123456, '1990-05-14');
  });

  it('informa que el email ya está registrado, normalizado', async () => {
    const checkEmail = vi.fn().mockResolvedValue({ estado: 'registrado' });
    const app = createApp({ authService: buildService({ checkEmail }) });

    const response = await request(app)
      .post('/auth/availability')
      .send({ email: '  Ana@Example.COM  ' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      emailDisponible: false,
      estadoEmail: 'registrado',
    });
    expect(checkEmail).toHaveBeenCalledWith('ana@example.com', undefined);
  });

  it('verifica ambos campos cuando se envían juntos', async () => {
    const checkDocumento = vi
      .fn()
      .mockResolvedValue({ estado: 'disponible', verificable: false });
    const checkEmail = vi.fn().mockResolvedValue({ estado: 'registrado' });
    const app = createApp({
      authService: buildService({ checkDocumento, checkEmail }),
    });

    const response = await request(app)
      .post('/auth/availability')
      .send({ numeroDocumento: '30123456', email: 'ana@example.com' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      numeroDocumentoDisponible: true,
      estadoDocumento: 'disponible',
      verificable: false,
      emailDisponible: false,
      estadoEmail: 'registrado',
    });
    expect(checkEmail).toHaveBeenCalledWith('ana@example.com', 30123456);
  });

  it('responde 400 cuando no se envía ningún dato', async () => {
    const app = createApp({ authService: buildService() });

    const response = await request(app).post('/auth/availability').send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /auth/sign-in', () => {
  it('responde 200 con el token', async () => {
    const signIn = vi.fn().mockResolvedValue({
      accessToken: 'jwt-firmado',
      tokenType: 'Bearer',
      expiresIn: 28800,
    });
    const app = createApp({ authService: buildService({ signIn }) });

    const response = await request(app)
      .post('/auth/sign-in')
      .send({ email: 'ana@example.com', password: 'secreto123' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      accessToken: 'jwt-firmado',
      tokenType: 'Bearer',
      expiresIn: 28800,
    });
  });

  it('pasa al service el email normalizado', async () => {
    const signIn = vi.fn().mockResolvedValue({
      accessToken: 't',
      tokenType: 'Bearer',
      expiresIn: 28800,
    });
    const app = createApp({ authService: buildService({ signIn }) });

    await request(app)
      .post('/auth/sign-in')
      .send({ email: '  Ana@Example.COM  ', password: 'secreto123' });

    expect(signIn).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password: 'secreto123',
    });
  });

  it('responde 400 si faltan campos', async () => {
    const app = createApp({ authService: buildService() });

    const response = await request(app).post('/auth/sign-in').send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('propaga el 401 INVALID_CREDENTIALS genérico (Review Focus)', async () => {
    const signIn = vi
      .fn()
      .mockRejectedValue(
        new AppError(
          401,
          'INVALID_CREDENTIALS',
          'El correo o la contraseña no son correctos.',
        ),
      );
    const app = createApp({ authService: buildService({ signIn }) });

    const response = await request(app)
      .post('/auth/sign-in')
      .send({ email: 'ana@example.com', password: 'mala' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(response.body.error.message).toBe(
      'El correo o la contraseña no son correctos.',
    );
  });
});

describe('GET /auth/me', () => {
  it('responde 200 con la sesión y sin credenciales (Review Focus)', async () => {
    const session = {
      usuario: {
        id: 'usuario-1',
        personaId: 'persona-1',
        mustChangePassword: true,
      },
      persona: {
        id: 'persona-1',
        nombre: 'Ana',
        apellido: 'Pérez',
        email: 'ana@example.com',
      },
      roles: [
        { id: 'rol-1', nombre: 'PACIENTE', idHospital: null, permisos: [] },
      ],
      hospitales: [],
    };
    const getSession = vi.fn().mockResolvedValue(session);
    const authenticate = (
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      res.locals.auth = { usuarioId: 'usuario-1' };
      next();
    };
    const app = createApp({
      authService: buildService({ getSession }),
      authenticate,
    });

    const response = await request(app)
      .get('/auth/me')
      .set('Authorization', 'Bearer valido');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(session);
    expect(JSON.stringify(response.body)).not.toContain('password');
    expect(getSession).toHaveBeenCalledWith('usuario-1');
  });
});

function appConAuth(service: Partial<AuthService>) {
  const authenticate = (
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    res.locals.auth = { usuarioId: 'usuario-1' };
    next();
  };
  return createApp({ authService: buildService(service), authenticate });
}

describe('PATCH /auth/password', () => {
  const body = {
    passwordActual: 'secreto123',
    passwordNuevo: 'otroSecreto456',
    passwordConfirmacion: 'otroSecreto456',
  };

  it('responde 204 y pasa el body saneado al service', async () => {
    const cambiarPassword = vi.fn().mockResolvedValue(undefined);
    const app = appConAuth({ cambiarPassword });

    const response = await request(app)
      .patch('/auth/password')
      .set('Authorization', 'Bearer valido')
      .send(body);

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
    expect(cambiarPassword).toHaveBeenCalledWith('usuario-1', body);
  });

  it('responde 400 si la confirmación no coincide', async () => {
    const cambiarPassword = vi.fn();
    const app = appConAuth({ cambiarPassword });

    const response = await request(app)
      .patch('/auth/password')
      .set('Authorization', 'Bearer valido')
      .send({ ...body, passwordConfirmacion: 'otra' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(cambiarPassword).not.toHaveBeenCalled();
  });

  it('propaga el 401 cuando la clave actual no es la correcta', async () => {
    const cambiarPassword = vi
      .fn()
      .mockRejectedValue(
        new AppError(
          401,
          'PASSWORD_INCORRECTA',
          'La contraseña actual no es correcta.',
        ),
      );
    const app = appConAuth({ cambiarPassword });

    const response = await request(app)
      .patch('/auth/password')
      .set('Authorization', 'Bearer valido')
      .send(body);

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('PASSWORD_INCORRECTA');
  });

  it('exige autenticacion', async () => {
    const app = createApp({ authService: buildService() });

    const response = await request(app).patch('/auth/password').send(body);

    expect(response.status).toBe(401);
  });
});

describe('PATCH /auth/perfil', () => {
  it('responde 204 y pasa el body al service', async () => {
    const actualizarPerfil = vi.fn().mockResolvedValue(undefined);
    const app = appConAuth({ actualizarPerfil });

    const response = await request(app)
      .patch('/auth/perfil')
      .set('Authorization', 'Bearer valido')
      .send({ passwordActual: 'secreto123', email: 'nuevo@correo.com' });

    expect(response.status).toBe(204);
    expect(actualizarPerfil).toHaveBeenCalledWith('usuario-1', {
      passwordActual: 'secreto123',
      email: 'nuevo@correo.com',
    });
  });

  it('propaga el 409 de email duplicado (Review Focus)', async () => {
    const actualizarPerfil = vi
      .fn()
      .mockRejectedValue(
        new AppError(
          409,
          'EMAIL_DUPLICADO',
          'El email ya está en uso por otra persona.',
        ),
      );
    const app = appConAuth({ actualizarPerfil });

    const response = await request(app)
      .patch('/auth/perfil')
      .set('Authorization', 'Bearer valido')
      .send({ passwordActual: 'secreto123', email: 'ocupado@correo.com' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_DUPLICADO');
  });

  it('exige la clave actual', async () => {
    const app = appConAuth({});

    const response = await request(app)
      .patch('/auth/perfil')
      .set('Authorization', 'Bearer valido')
      .send({ email: 'nuevo@correo.com' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('normaliza el email igual que el alta (Review Focus)', async () => {
    const actualizarPerfil = vi.fn().mockResolvedValue(undefined);
    const app = appConAuth({ actualizarPerfil });

    const response = await request(app)
      .patch('/auth/perfil')
      .set('Authorization', 'Bearer valido')
      .send({
        passwordActual: 'secreto123',
        email: '  Nuevo@Correo.COM  ',
      });

    expect(response.status).toBe(204);
    expect(actualizarPerfil).toHaveBeenCalledWith('usuario-1', {
      passwordActual: 'secreto123',
      email: 'nuevo@correo.com',
    });
  });

  it('acepta el email vacio como "sin cambio"', async () => {
    const actualizarPerfil = vi.fn().mockResolvedValue(undefined);
    const app = appConAuth({ actualizarPerfil });

    const response = await request(app)
      .patch('/auth/perfil')
      .set('Authorization', 'Bearer valido')
      .send({ passwordActual: 'secreto123', email: '' });

    expect(response.status).toBe(204);
  });
});
