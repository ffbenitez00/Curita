import cors from 'cors';
import express from 'express';

import { pool } from './db.js';
import { env } from './env.js';

export const app = express();

app.use(cors({ origin: env.corsOrigins }));
app.use(express.json());

app.get('/ping', (_req, res) => {
  res.json({ message: 'pong' });
});

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'up' });
  } catch {
    res.status(503).json({ status: 'error', db: 'down' });
  }
});
