import cors from 'cors';
import express, { type RequestHandler } from 'express';

import { pool } from './db.js';
import { env } from './env.js';
import { errorHandler } from './middleware/error-handler.js';
import {
  authDependencies,
  authenticate as defaultAuthenticate,
} from './modules/auth/auth.dependencies.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import {
  createAuthService,
  type AuthService,
} from './modules/auth/auth.service.js';
import {
  dashboardRequireRole as defaultDashboardRequireRole,
  dashboardService as defaultDashboardService,
} from './modules/dashboard/dashboard.dependencies.js';
import { createDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import type { DashboardService } from './modules/dashboard/dashboard.service.js';

export type AppDependencies = {
  authService?: AuthService;
  authenticate?: RequestHandler;
  dashboardService?: DashboardService;
  dashboardRequireRole?: RequestHandler;
};

export function createApp({
  authService = createAuthService(authDependencies),
  authenticate = defaultAuthenticate,
  dashboardService = defaultDashboardService,
  dashboardRequireRole = defaultDashboardRequireRole,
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

  app.use('/auth', createAuthRouter(authService, authenticate));
  app.use(
    '/dashboard',
    createDashboardRouter(dashboardService, authenticate, dashboardRequireRole),
  );

  app.use(errorHandler);

  return app;
}

export const app = createApp();
