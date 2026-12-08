import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { IaService } from '../src/modules/ia/ia.service.js';

function servicioFake(overrides: Partial<IaService> = {}): IaService {
  return {
    estado: vi.fn().mockReturnValue({
      configurado: true,
      proveedor: 'fake',
      modelos: {
        asistente: 'modelo-asistente',
        redaccion: 'modelo-redaccion',
        resumen: 'modelo-resumen',
        imagen: 'modelo-imagen',
      },
      capacidades: {
        asistente: true,
        redaccion: true,
        resumen: true,
        imagen: true,
      },
      cuota: { restantesHora: 19, restantesDia: 99 },
    }),
    generarTexto: vi.fn(),
    generarEstructurado: vi.fn(),
    ...overrides,
  };
}

const conAuth: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = { usuarioId: 'u1' };
  next();
};

const sinAuth: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = undefined;
  next();
};

const rechaza: express.RequestHandler = (_req, _res, next) =>
  next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));

function app(
  service: IaService = servicioFake(),
  authenticate: express.RequestHandler = conAuth,
) {
  return createApp({ iaService: service, authenticate });
}

describe('GET /ia/estado', () => {
  it('devuelve modelos, capacidades y cuota del usuario autenticado', async () => {
    const respuesta = await request(app()).get('/ia/estado');

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.configurado).toBe(true);
    expect(respuesta.body.modelos.resumen).toBe('modelo-resumen');
    expect(respuesta.body.cuota).toEqual({
      restantesHora: 19,
      restantesDia: 99,
    });
  });

  it('exige un usuario autenticado', async () => {
    const respuesta = await request(app(servicioFake(), sinAuth)).get(
      '/ia/estado',
    );

    expect(respuesta.status).toBe(401);
    expect(respuesta.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('respeta el rechazo del middleware de autenticacion', async () => {
    const respuesta = await request(app(servicioFake(), rechaza)).get(
      '/ia/estado',
    );

    expect(respuesta.status).toBe(401);
  });

  it('no expone la clave del proveedor', async () => {
    const respuesta = await request(app()).get('/ia/estado');

    expect(JSON.stringify(respuesta.body)).not.toMatch(/apiKey|api_key/i);
  });
});
