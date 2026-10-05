import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  validateBody,
  validateParams,
  validateQuery,
} from '../src/middleware/validate.js';

// Registra el handler en dos rutas: `path` no responde nunca (para comprobar el
// 400 que dispara el error handler) y `okPath` responde ok al superar la
// validacion. `okPath` lleva `:id` cuando el handler valida params de ruta,
// porque Express solo puebla `req.params` con segmentos con nombre.
function appWith(handler: express.RequestHandler, path = '/x', okPath = '/y') {
  const app = express();
  app.use(express.json());
  app.all(path, handler);
  app.all(okPath, handler, (_req, res) => {
    res.json({ ok: true });
  });
  app.use(
    (
      error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      void _next;
      const appError = error as {
        status: number;
        code: string;
        details?: unknown;
      };
      res.status(appError.status).json({
        error: { code: appError.code, details: appError.details },
      });
    },
  );
  return app;
}

const querySchema = z.object({
  pagina: z.coerce.number().int().min(1),
});

const paramsSchema = z.object({ id: z.uuid() });

const uuidValido = '3f0b6c1a-8b4a-4a1e-9c2d-7e5f4a3b2c1d';

describe('validateQuery', () => {
  it('escribe el dato coerceceado en res.locals.query', async () => {
    const res = await request(appWith(validateQuery(querySchema), '/x', '/y'))
      .get('/y?pagina=3')
      .expect(200);

    expect(res.body).toEqual({ ok: true });
  });

  it('responde 400 con details cuando la query no valida', async () => {
    const res = await request(appWith(validateQuery(querySchema))).get(
      '/x?pagina=abc',
    );

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([
      { field: 'query.pagina', message: expect.any(String) },
    ]);
  });
});

describe('validateParams', () => {
  it('valida y escribe res.locals.params', async () => {
    const res = await request(
      appWith(validateParams(paramsSchema), '/x', '/y/:id'),
    ).get(`/y/${uuidValido}`);

    expect(res.status).toBe(200);
  });

  it('responde 400 con el nombre del campo cuando el id no es uuid', async () => {
    const res = await request(
      appWith(validateParams(paramsSchema), '/x/:id'),
    ).get('/x/no-es-uuid');

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: 'params.id', message: expect.any(String) },
    ]);
  });
});

describe('validateBody', () => {
  it('mantiene el comportamiento existente', async () => {
    const res = await request(appWith(validateBody(querySchema), '/x', '/y'))
      .post('/y')
      .send({ pagina: 2 })
      .expect(200);

    expect(res.body).toEqual({ ok: true });
  });

  it('reporta el campo sin prefijo de fuente', async () => {
    const res = await request(appWith(validateBody(querySchema)))
      .post('/x')
      .send({ pagina: 'abc' });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: 'pagina', message: expect.any(String) },
    ]);
  });
});
