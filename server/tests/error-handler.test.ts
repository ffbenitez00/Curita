import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AppError } from '../src/lib/http-error.js';
import { errorHandler } from '../src/middleware/error-handler.js';

function createTestApp(error: unknown) {
  const app = express();
  app.get('/boom', () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  it('responde un AppError con su status, código y detalles', async () => {
    const response = await request(
      createTestApp(
        new AppError(400, 'VALIDATION_ERROR', 'Hay datos inválidos.', [
          { field: 'email', message: 'Correo inválido.' },
        ]),
      ),
    ).get('/boom');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Hay datos inválidos.',
        details: [{ field: 'email', message: 'Correo inválido.' }],
      },
    });
  });

  it('mapea la violación de documento a 409 DOCUMENT_ALREADY_REGISTERED', async () => {
    const error = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'persona_numero_documento_unique',
    });

    const response = await request(createTestApp(error)).get('/boom');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DOCUMENT_ALREADY_REGISTERED');
    expect(response.body.error.message).toBe(
      'Los datos proporcionados ya se encuentran registrados.',
    );
  });

  it('mapea la violación de email a 409 EMAIL_ALREADY_REGISTERED', async () => {
    const error = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'persona_email_lower_idx',
    });

    const response = await request(createTestApp(error)).get('/boom');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(response.body.error.message).toBe(
      'El correo electrónico ya se encuentra registrado.',
    );
  });

  it('mapea la violación de email envuelta por Drizzle a 409 EMAIL_ALREADY_REGISTERED', async () => {
    const pg = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'persona_email_lower_idx',
    });
    const wrapped = Object.assign(new Error('Failed query'), {
      name: 'DrizzleQueryError',
      cause: pg,
    });

    const response = await request(createTestApp(wrapped)).get('/boom');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(response.body.error.message).toBe(
      'El correo electrónico ya se encuentra registrado.',
    );
  });

  it('mapea la violación de documento envuelta por Drizzle a 409 DOCUMENT_ALREADY_REGISTERED', async () => {
    const pg = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'persona_numero_documento_unique',
    });
    const wrapped = Object.assign(new Error('Failed query'), {
      name: 'DrizzleQueryError',
      cause: pg,
    });

    const response = await request(createTestApp(wrapped)).get('/boom');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DOCUMENT_ALREADY_REGISTERED');
    expect(response.body.error.message).toBe(
      'Los datos proporcionados ya se encuentran registrados.',
    );
  });

  it('responde 500 genérico sin filtrar información sensible', async () => {
    const response = await request(
      createTestApp(new Error('password_hash=abc password=secreto')),
    ).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'No se pudo completar la operación.',
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('secreto');
  });
});
