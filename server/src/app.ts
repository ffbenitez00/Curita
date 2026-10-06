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
import {
  farmacoRequireAdmin as defaultFarmacoRequireAdmin,
  farmacoService as defaultFarmacoService,
} from './modules/farmaco/farmaco.dependencies.js';
import { createFarmacoRouter } from './modules/farmaco/farmaco.routes.js';
import type { FarmacoService } from './modules/farmaco/farmaco.service.js';
import {
  estudioRequireActor as defaultEstudioRequireActor,
  estudioService as defaultEstudioService,
} from './modules/estudio/estudio.dependencies.js';
import { createEstudioRouter } from './modules/estudio/estudio.routes.js';
import type { EstudioService } from './modules/estudio/estudio.service.js';
import {
  hospitalRequireSuperAdmin as defaultHospitalRequireSuperAdmin,
  hospitalService as defaultHospitalService,
} from './modules/hospital/hospital.dependencies.js';
import { createHospitalRouter } from './modules/hospital/hospital.routes.js';
import type { HospitalService } from './modules/hospital/hospital.service.js';
import {
  usuarioRequireHospital as defaultUsuarioRequireHospital,
  usuarioService as defaultUsuarioService,
} from './modules/usuario/usuario.dependencies.js';
import { createUsuarioRouter } from './modules/usuario/usuario.routes.js';
import type { UsuarioService } from './modules/usuario/usuario.service.js';
import {
  loteRequireAdmin as defaultLoteRequireAdmin,
  loteRequireDespacho as defaultLoteRequireDespacho,
  loteRequireHospital as defaultLoteRequireHospital,
  loteRequireMedico as defaultLoteRequireMedico,
  loteService as defaultLoteService,
} from './modules/lote/lote.dependencies.js';
import { createLoteRouter } from './modules/lote/lote.routes.js';
import type { LoteService } from './modules/lote/lote.service.js';
import {
  permisoRequireAdmin as defaultPermisoRequireAdmin,
  permisoRequireSuperAdmin as defaultPermisoRequireSuperAdmin,
  permisoService as defaultPermisoService,
} from './modules/permiso/permiso.dependencies.js';
import { createPermisoRouter } from './modules/permiso/permiso.routes.js';
import type { PermisoService } from './modules/permiso/permiso.service.js';
import {
  profesionalRequireActor as defaultProfesionalRequireActor,
  profesionalService as defaultProfesionalService,
} from './modules/profesional/profesional.dependencies.js';
import { createProfesionalRouter } from './modules/profesional/profesional.routes.js';
import type { ProfesionalService } from './modules/profesional/profesional.service.js';
import {
  turnoRequireAdmin as defaultTurnoRequireAdmin,
  turnoRequireEstado as defaultTurnoRequireEstado,
  turnoRequireHospital as defaultTurnoRequireHospital,
  turnoRequireVisita as defaultTurnoRequireVisita,
  turnoService as defaultTurnoService,
} from './modules/turno/turno.dependencies.js';
import { createTurnoRouter } from './modules/turno/turno.routes.js';
import type { TurnoService } from './modules/turno/turno.service.js';

export type AppDependencies = {
  authService?: AuthService;
  authenticate?: RequestHandler;
  dashboardService?: DashboardService;
  dashboardRequireRole?: RequestHandler;
  profesionalService?: ProfesionalService;
  profesionalRequireActor?: RequestHandler;
  permisoService?: PermisoService;
  permisoRequireAdmin?: RequestHandler;
  permisoRequireSuperAdmin?: RequestHandler;
  estudioService?: EstudioService;
  estudioRequireActor?: RequestHandler;
  hospitalService?: HospitalService;
  hospitalRequireSuperAdmin?: RequestHandler;
  usuarioService?: UsuarioService;
  usuarioRequireHospital?: RequestHandler;
  turnoService?: TurnoService;
  turnoRequireHospital?: RequestHandler;
  turnoRequireAdmin?: RequestHandler;
  turnoRequireEstado?: RequestHandler;
  turnoRequireVisita?: RequestHandler;
  farmacoService?: FarmacoService;
  farmacoRequireAdmin?: RequestHandler;
  loteService?: LoteService;
  loteRequireHospital?: RequestHandler;
  loteRequireAdmin?: RequestHandler;
  loteRequireDespacho?: RequestHandler;
  loteRequireMedico?: RequestHandler;
};

export function createApp({
  authService = createAuthService(authDependencies),
  authenticate = defaultAuthenticate,
  dashboardService = defaultDashboardService,
  dashboardRequireRole = defaultDashboardRequireRole,
  profesionalService = defaultProfesionalService,
  profesionalRequireActor = defaultProfesionalRequireActor,
  permisoService = defaultPermisoService,
  permisoRequireAdmin = defaultPermisoRequireAdmin,
  permisoRequireSuperAdmin = defaultPermisoRequireSuperAdmin,
  estudioService = defaultEstudioService,
  estudioRequireActor = defaultEstudioRequireActor,
  hospitalService = defaultHospitalService,
  hospitalRequireSuperAdmin = defaultHospitalRequireSuperAdmin,
  usuarioService = defaultUsuarioService,
  usuarioRequireHospital = defaultUsuarioRequireHospital,
  turnoService = defaultTurnoService,
  turnoRequireHospital = defaultTurnoRequireHospital,
  turnoRequireAdmin = defaultTurnoRequireAdmin,
  turnoRequireEstado = defaultTurnoRequireEstado,
  turnoRequireVisita = defaultTurnoRequireVisita,
  farmacoService = defaultFarmacoService,
  farmacoRequireAdmin = defaultFarmacoRequireAdmin,
  loteService = defaultLoteService,
  loteRequireHospital = defaultLoteRequireHospital,
  loteRequireAdmin = defaultLoteRequireAdmin,
  loteRequireDespacho = defaultLoteRequireDespacho,
  loteRequireMedico = defaultLoteRequireMedico,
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
  // Rutas absolutas (`/profesionales`, `/especialidades`), por eso cuelga de `/`.
  app.use(
    '/',
    createProfesionalRouter(
      profesionalService,
      authenticate,
      profesionalRequireActor,
    ),
  );
  app.use(
    '/',
    createEstudioRouter(estudioService, authenticate, estudioRequireActor),
  );
  app.use(
    '/',
    createHospitalRouter(
      hospitalService,
      authenticate,
      hospitalRequireSuperAdmin,
    ),
  );
  app.use(
    '/',
    createUsuarioRouter(usuarioService, authenticate, usuarioRequireHospital),
  );
  app.use(
    '/',
    createPermisoRouter(
      permisoService,
      authenticate,
      permisoRequireAdmin,
      permisoRequireSuperAdmin,
    ),
  );
  app.use(
    '/',
    createTurnoRouter(
      turnoService,
      authenticate,
      turnoRequireHospital,
      turnoRequireAdmin,
      turnoRequireEstado,
      turnoRequireVisita,
    ),
  );
  // Montado al final: `GET /condiciones` vive en el router de `estudio` y el
  // orden de `app.use` decide cual responde primero.
  app.use(
    '/',
    createFarmacoRouter(farmacoService, authenticate, farmacoRequireAdmin),
  );
  app.use(
    '/',
    createLoteRouter(
      loteService,
      authenticate,
      loteRequireHospital,
      loteRequireAdmin,
      loteRequireMedico,
      loteRequireDespacho,
    ),
  );

  app.use(errorHandler);

  return app;
}

export const app = createApp();
