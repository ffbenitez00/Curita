import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { app } from '../src/app.js';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('../src/db.js', () => ({
  pool: { query },
  db: {},
  withTransaction: vi.fn(),
}));

describe('GET /health', () => {
  afterEach(() => {
    query.mockReset();
  });

  it('responde que la base está disponible', async () => {
    query.mockResolvedValueOnce({ rows: [] });

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', db: 'up' });
  });

  it('responde 503 cuando la base falla', async () => {
    query.mockRejectedValueOnce(new Error('conexión rechazada'));

    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'error', db: 'down' });
  });
});
