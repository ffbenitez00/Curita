import cors from 'cors';
import express, { type RequestHandler } from 'express';

import { pool } from './db.js';
import { env } from './env.js';
import {
  requirePermisosActivos as defaultRequirePermisosActivos,
  requirePermiso as defaultRequirePermiso,
} from './middleware/authorize.dependencies.js';
import type { RequirePermiso } from './middleware/authorize.js';
import { errorHandler } from './middleware/error-handler.js';
import { createAuditoriaMiddleware } from './middleware/auditoria.js';
import { AppError } from './lib/http-error.js';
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
  auditoriaRequireActor as defaultAuditoriaRequireActor,
  auditoriaService as defaultAuditoriaService,
} from './modules/auditoria/auditoria.dependencies.js';
import { createAuditoriaRouter } from './modules/auditoria/auditoria.routes.js';
import type { AuditoriaService } from './modules/auditoria/auditoria.service.js';
import {
  dashboardRequireRole as defaultDashboardRequireRole,
  dashboardService as defaultDashboardService,
} from './modules/dashboard/dashboard.dependencies.js';
import { createDashboardRouter } from './modules/dashboard/dashboard.routes.js';
import type { DashboardService } from './modules/dashboard/dashboard.service.js';
import { condicionService as defaultCondicionService } from './modules/condicion/condicion.dependencies.js';
import { createCondicionRouter } from './modules/condicion/condicion.routes.js';
import type { CondicionService } from './modules/condicion/condicion.service.js';
import {
  farmacoRequireAdmin as defaultFarmacoRequireAdmin,
  farmacoRequireAdminGlobal as defaultFarmacoRequireAdminGlobal,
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
  historialPropioRequireActor as defaultHistorialPropioRequireActor,
  historialRequireActor as defaultHistorialRequireActor,
  historialRequireActorBody as defaultHistorialRequireActorBody,
  historialService as defaultHistorialService,
} from './modules/historial/historial.dependencies.js';
import { createHistorialRouter } from './modules/historial/historial.routes.js';
import type { HistorialService } from './modules/historial/historial.service.js';
import {
  hospitalRequireConfiguracion as defaultHospitalRequireConfiguracion,
  hospitalRequireSuperAdmin as defaultHospitalRequireSuperAdmin,
  hospitalService as defaultHospitalService,
} from './modules/hospital/hospital.dependencies.js';
import { createHospitalRouter } from './modules/hospital/hospital.routes.js';
import type { HospitalService } from './modules/hospital/hospital.service.js';
import {
  asistenteService as defaultAsistenteService,
  imagenLoteService as defaultImagenLoteService,
  iaService as defaultIaService,
  redaccionService as defaultRedaccionService,
  requireRolAsignadoIA as defaultRequireRolAsignadoIA,
  resumenService as defaultResumenService,
} from './modules/ia/ia.dependencies.js';
import type { RequireRolAsignadoIA } from './modules/ia/ia.roles.middleware.js';
import { createIaRouter } from './modules/ia/ia.routes.js';
import type { AsistenteService } from './modules/ia/asistente.service.js';
import type { ImagenLoteService } from './modules/ia/imagen-lote.service.js';
import type { IaService } from './modules/ia/ia.service.js';
import type { RedaccionService } from './modules/ia/redaccion.service.js';
import type { ResumenService } from './modules/ia/resumen.service.js';
import {
  pacientePropioRequireActor as defaultPacientePropioRequireActor,
  pacienteService as defaultPacienteService,
} from './modules/paciente/paciente.dependencies.js';
import { createPacienteRouter } from './modules/paciente/paciente.routes.js';
import type { PacienteService } from './modules/paciente/paciente.service.js';
import {
  usuarioRequireHospital as defaultUsuarioRequireHospital,
  usuarioRequireSuperAdminGlobal as defaultUsuarioRequireSuperAdminGlobal,
  usuarioService as defaultUsuarioService,
} from './modules/usuario/usuario.dependencies.js';
import { createUsuarioRouter } from './modules/usuario/usuario.routes.js';
import type { UsuarioService } from './modules/usuario/usuario.service.js';
import {
  loteRequireAdmin as defaultLoteRequireAdmin,
  loteRequireHospital as defaultLoteRequireHospital,
  loteRequireMedico as defaultLoteRequireMedico,
  loteRequireOperacionFarmacia as defaultLoteRequireOperacionFarmacia,
  loteRequireReceta as defaultLoteRequireReceta,
  loteRequireRecetasTodas as defaultLoteRequireRecetasTodas,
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
  requirePermiso?: RequirePermiso;
  requirePermisosActivos?: RequestHandler;
  auditoriaService?: AuditoriaService;
  auditoriaRequireActor?: RequestHandler;
  dashboardService?: DashboardService;
  dashboardRequireRole?: RequestHandler;
  condicionService?: CondicionService;
  pacienteService?: PacienteService;
  pacientePropioRequireActor?: RequestHandler;
  profesionalService?: ProfesionalService;
  profesionalRequireActor?: RequestHandler;
  permisoService?: PermisoService;
  permisoRequireAdmin?: RequestHandler;
  permisoRequireSuperAdmin?: RequestHandler;
  estudioService?: EstudioService;
  estudioRequireActor?: RequestHandler;
  historialService?: HistorialService;
  historialRequireActor?: RequestHandler;
  historialRequireActorBody?: RequestHandler;
  historialPropioRequireActor?: RequestHandler;
  hospitalService?: HospitalService;
  hospitalRequireSuperAdmin?: RequestHandler;
  hospitalRequireConfiguracion?: RequestHandler;
  iaService?: IaService;
  asistenteService?: AsistenteService;
  redaccionService?: RedaccionService;
  imagenLoteService?: ImagenLoteService;
  resumenService?: ResumenService;
  iaRequireRolAsignado?: RequireRolAsignadoIA;
  usuarioService?: UsuarioService;
  usuarioRequireHospital?: RequestHandler;
  usuarioRequireSuperAdminGlobal?: RequestHandler;
  turnoService?: TurnoService;
  turnoRequireHospital?: RequestHandler;
  turnoRequireAdmin?: RequestHandler;
  turnoRequireEstado?: RequestHandler;
  turnoRequireVisita?: RequestHandler;
  farmacoService?: FarmacoService;
  farmacoRequireAdmin?: RequestHandler;
  farmacoRequireAdminGlobal?: RequestHandler;
  loteService?: LoteService;
  loteRequireHospital?: RequestHandler;
  loteRequireRecetasTodas?: RequestHandler;
  loteRequireAdmin?: RequestHandler;
  loteRequireOperacionFarmacia?: RequestHandler;
  loteRequireMedico?: RequestHandler;
  loteRequireReceta?: RequestHandler;
};

const auditoriaNoop: AuditoriaService = {
  async registrar() {},
  async listar() {
    return { filas: [], total: 0 };
  },
  async obtener() {
    throw new AppError(
      404,
      'AUDITORIA_NO_ENCONTRADA',
      'El evento de auditoría no existe.',
    );
  },
};

function auditoriaPorDefecto(): AuditoriaService {
  // Vitest levanta decenas de requests de mutacion con servicios inyectados y
  // sin base: la bitacora real solo se usa fuera del entorno de test.
  return process.env.NODE_ENV === 'test'
    ? auditoriaNoop
    : defaultAuditoriaService;
}

export function createApp({
  authService = createAuthService(authDependencies),
  authenticate = defaultAuthenticate,
  requirePermiso = defaultRequirePermiso,
  requirePermisosActivos = defaultRequirePermisosActivos,
  auditoriaService = auditoriaPorDefecto(),
  auditoriaRequireActor = defaultAuditoriaRequireActor,
  dashboardService = defaultDashboardService,
  dashboardRequireRole = defaultDashboardRequireRole,
  condicionService = defaultCondicionService,
  pacienteService = defaultPacienteService,
  pacientePropioRequireActor = defaultPacientePropioRequireActor,
  profesionalService = defaultProfesionalService,
  profesionalRequireActor = defaultProfesionalRequireActor,
  permisoService = defaultPermisoService,
  permisoRequireAdmin = defaultPermisoRequireAdmin,
  permisoRequireSuperAdmin = defaultPermisoRequireSuperAdmin,
  estudioService = defaultEstudioService,
  estudioRequireActor = defaultEstudioRequireActor,
  historialService = defaultHistorialService,
  historialRequireActor = defaultHistorialRequireActor,
  historialRequireActorBody = defaultHistorialRequireActorBody,
  historialPropioRequireActor = defaultHistorialPropioRequireActor,
  hospitalService = defaultHospitalService,
  hospitalRequireSuperAdmin = defaultHospitalRequireSuperAdmin,
  hospitalRequireConfiguracion = defaultHospitalRequireConfiguracion,
  iaService = defaultIaService,
  asistenteService = defaultAsistenteService,
  redaccionService = defaultRedaccionService,
  imagenLoteService = defaultImagenLoteService,
  resumenService = defaultResumenService,
  iaRequireRolAsignado = defaultRequireRolAsignadoIA,
  usuarioService = defaultUsuarioService,
  usuarioRequireHospital = defaultUsuarioRequireHospital,
  usuarioRequireSuperAdminGlobal = defaultUsuarioRequireSuperAdminGlobal,
  turnoService = defaultTurnoService,
  turnoRequireHospital = defaultTurnoRequireHospital,
  turnoRequireAdmin = defaultTurnoRequireAdmin,
  turnoRequireEstado = defaultTurnoRequireEstado,
  turnoRequireVisita = defaultTurnoRequireVisita,
  farmacoService = defaultFarmacoService,
  farmacoRequireAdmin = defaultFarmacoRequireAdmin,
  farmacoRequireAdminGlobal = defaultFarmacoRequireAdminGlobal,
  loteService = defaultLoteService,
  loteRequireHospital = defaultLoteRequireHospital,
  loteRequireRecetasTodas = defaultLoteRequireRecetasTodas,
  loteRequireAdmin = defaultLoteRequireAdmin,
  loteRequireOperacionFarmacia = defaultLoteRequireOperacionFarmacia,
  loteRequireMedico = defaultLoteRequireMedico,
  loteRequireReceta = defaultLoteRequireReceta,
}: AppDependencies = {}): express.Express {
  const app = express();

  app.use(cors({ origin: env.corsOrigins }));
  // Limite explicito: el default de Express (100kb) es el mismo, pero dejarlo
  // escrito evita que un cambio futuro lo amplie sin revisar el contrato de IA.
  // Las imagenes no viajan por JSON: usan multipart con su propio limite.
  app.use(express.json({ limit: '100kb' }));
  app.use(createAuditoriaMiddleware(auditoriaService));

  app.get('/ping', (_req, res) => {
    res.json({ message: 'pong' });
  });

  // Logos institucionales (`{id}.png`) servidos como estaticos sin auth. El
  // client los pide por `/api/logos/...`: el reverse proxy (Vite/nginx) deja
  // fuera del rewrite a `/api` asi que el server los ve en `/logos/...`.
  // `maxAge: 0` + validadores (ETag/Last-Modified) sacan el caché fuerte: al
  // reemplazar un logo el browser revalida y baja la versión nueva.
  app.use('/logos', express.static(env.uploadsDir, { maxAge: '0' }));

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
  // Hub de IA: diagnostico, asistente, rutas, redaccion e imagenes de lotes.
  // Las demas features cuelgan del mismo router en sus etapas.
  app.use(
    '/',
    createIaRouter(
      iaService,
      authenticate,
      asistenteService,
      redaccionService,
      imagenLoteService,
      resumenService,
      requirePermisosActivos,
      requirePermiso,
      iaRequireRolAsignado,
      loteRequireHospital,
      loteRequireAdmin,
      historialRequireActorBody,
    ),
  );
  // Rutas absolutas (`/profesionales`, `/especialidades`), por eso cuelga de `/`.
  app.use(
    '/',
    createProfesionalRouter(
      profesionalService,
      authenticate,
      profesionalRequireActor,
      requirePermiso,
    ),
  );
  app.use(
    '/',
    createEstudioRouter(
      estudioService,
      authenticate,
      estudioRequireActor,
      requirePermiso,
    ),
  );
  app.use(
    '/',
    createHospitalRouter(
      hospitalService,
      authenticate,
      hospitalRequireSuperAdmin,
      hospitalRequireConfiguracion,
      requirePermiso,
    ),
  );
  app.use(
    '/',
    createUsuarioRouter(
      usuarioService,
      authenticate,
      usuarioRequireHospital,
      usuarioRequireSuperAdminGlobal,
      requirePermiso,
    ),
  );
  app.use(
    '/',
    createPermisoRouter(
      permisoService,
      authenticate,
      permisoRequireAdmin,
      permisoRequireSuperAdmin,
      requirePermiso,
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
      requirePermiso,
    ),
  );
  // Catalogo global de condiciones y contraindicaciones. `GET /condiciones`
  // vive aca: salio del router de `estudio` en el plan RBAC.
  app.use(
    '/',
    createCondicionRouter(condicionService, authenticate, requirePermiso),
  );
  app.use(
    '/',
    createAuditoriaRouter(
      auditoriaService,
      authenticate,
      auditoriaRequireActor,
      requirePermiso,
    ),
  );
  // Historial clinico del paciente, gateado por recepcion en el hospital activo.
  app.use(
    '/',
    createHistorialRouter(
      historialService,
      authenticate,
      historialRequireActor,
      historialPropioRequireActor,
      requirePermiso,
    ),
  );
  // Catalogo global de pacientes: registro medico, sin alcance por hospital.
  app.use(
    '/',
    createPacienteRouter(
      pacienteService,
      authenticate,
      pacientePropioRequireActor,
      requirePermiso,
    ),
  );
  // `GET /condiciones` no se declara aca: ya lo expone el router de `condicion`,
  // montado antes. Montarlo tambien lo dejaria muerto, porque Express resuelve
  // contra el primer handler que coincide.
  app.use(
    '/',
    createFarmacoRouter(
      farmacoService,
      authenticate,
      farmacoRequireAdmin,
      farmacoRequireAdminGlobal,
      requirePermiso,
    ),
  );
  app.use(
    '/',
    createLoteRouter(
      loteService,
      authenticate,
      loteRequireHospital,
      loteRequireRecetasTodas,
      loteRequireAdmin,
      loteRequireMedico,
      loteRequireOperacionFarmacia,
      requirePermiso,
      loteRequireReceta,
    ),
  );

  app.use(errorHandler);

  return app;
}

export const app = createApp();
