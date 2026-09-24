import cors from 'cors';
import express from 'express';

import { pool } from './db.js';
import { env } from './env.js';
import { errorHandler } from './middleware/error-handler.js';
import { authDependencies } from './modules/auth/auth.dependencies.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import {
  createAuthService,
  type AuthService,
} from './modules/auth/auth.service.js';

export type AppDependencies = {
  authService?: AuthService;
};

export function createApp({
  authService = createAuthService(authDependencies),
}: AppDependencies = {}): express.Express {
  const app = express();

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

  app.use('/auth', createAuthRouter(authService));

  app.use(errorHandler);

  return app;
}

export const app = createApp();
