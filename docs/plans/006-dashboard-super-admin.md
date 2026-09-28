# Dashboard de administración global (SUPER_ADMIN) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: usar `superpowers:subagent-driven-development` o `superpowers:executing-plans`. Pasos con checkbox.

**Goal:** Habilitar `/dashboard` exclusivo para `SUPER_ADMIN` con shell persistente (sidebar + header + contenido) y resumen real del sistema, protegido en front y backend.

**Architecture:** Módulo server `dashboard` (routes→controller→service→repository de solo lectura) montado con `authenticate` + rol global; en client, rutas anidadas bajo `DashboardLayout` (React Router `Outlet`), datos con TanStack Query y componentes presentacionales reutilizables.

**Tech Stack:** Express 5 + Drizzle + Vitest/supertest (server); React 19 + React Router 8 + TanStack Query + HeroUI v3 + Storybook 10 (client).

**Spec:** `docs/specs/006-dashboard-super-admin.md`

**Nota de ejecución:** El usuario pidió NO realizar commits; dejar la implementación en el working tree para su review final. Los subagentes no deben ejecutar `git add`/`git commit`.

## Global Constraints

- TypeScript `strict`; imports relativos en `server` con extensión `.js` (NodeNext).
- Layering server `routes → controllers → services → repositories → db`; `services`/`repositories` no importan Express.
- Identificadores en inglés; copy/UI, docs y dominio DB en español.
- PK/timestamps/soft delete según AGENTS.md; no se modifica esquema en esta historia.
- Client: único acceso HTTP en `services` (`apiFetch`); data fetching con TanStack Query en `hooks`; `@/*` → `src/*`.
- Sin dependencias nuevas. Conventional Commits `type(scope): descripción` (scope `server`/`client`).
- Rol referenciado por `ROLES.SUPER_ADMIN`, nunca UUID hardcodeado.
- Dashboard solo desktop; sin notificaciones; sin turnos/alertas; indicadores siempre desde backend.
- Prettier (single quotes, semicolons, trailing commas) + `prettier-plugin-tailwindcss`; correr `format` antes de terminar.

## Review Focus

1. Usuario con `SUPER_ADMIN` **por hospital** (`id_hospital NOT NULL`) → debe recibir **403** (el rol global es requisito).
2. Base vacía (0 hospitales/usuarios/pacientes) → overview muestra `0` y estados vacíos sin romper.
3. Actividad reciente sin filas → `[]` y estado vacío en UI (no error).
4. Seed con `SUPER_ADMIN_EMAIL` ausente o usuario inexistente → exit code 1, sin escrituras parciales.
5. `GET /dashboard/resumen` sin token → **401**; con token sin rol → **403** (nunca 500).

---

## Task 1: Middleware de rol global

**Files:**
- Modify: `server/src/middleware/authorize.ts`
- Test: `server/tests/authorize-middleware.test.ts`

**Interfaces:**
- Consumes: `UsuarioRolRepository.listarAsignacionesActivas(usuarioId): Promise<AsignacionActiva[]>` (ya existe; `AsignacionActiva = { idRol; rolNombre; idHospital: string | null }`).
- Produces: `createRequireGlobalRole(repo) => (rolesPermitidos: string[]) => RequestHandler` — exige `idHospital === null`.

- [ ] **Step 1: Escribir el test que falla**

```ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createRequireGlobalRole } from '../src/middleware/authorize.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

function appWith(rolNombre: string | null, idHospital: string | null) {
  const repo = {
    listarAsignacionesActivas: vi.fn().mockResolvedValue(
      rolNombre ? [{ idRol: 'r1', rolNombre, idHospital }] : [],
    ),
  } as unknown as UsuarioRolRepository;
  const app = express();
  app.get(
    '/x',
    (req, res, next) => {
      res.locals.auth = { usuarioId: 'u1' };
      next();
    },
    createRequireGlobalRole(repo)(['SUPER_ADMIN']),
    (_req, res) => res.json({ ok: true }),
  );
  return app;
}

describe('createRequireGlobalRole', () => {
  it('permite SUPER_ADMIN global', async () => {
    const res = await request(appWith('SUPER_ADMIN', null)).get('/x');
    expect(res.status).toBe(200);
  });

  it('rechaza 403 si el rol está asignado a un hospital', async () => {
    const res = await request(appWith('SUPER_ADMIN', 'hospital-1')).get('/x');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('rechaza 403 sin asignaciones', async () => {
    const res = await request(appWith(null, null)).get('/x');
    expect(res.status).toBe(403);
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npm test -- authorize-middleware` (desde `server`)
Expected: FAIL — `createRequireGlobalRole is not a function`.

- [ ] **Step 3: Implementar**

Agregar al final de `server/src/middleware/authorize.ts`:

```ts
export function createRequireGlobalRole(usuarioRolRepository: AuthRepository) {
  return (rolesPermitidos: string[]): RequestHandler => {
    return async (_req, res, next) => {
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }
      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
      const tieneRolGlobal = asignaciones.some(
        (asignacion) =>
          asignacion.idHospital === null &&
          rolesPermitidos.includes(asignacion.rolNombre),
      );
      if (!tieneRolGlobal) {
        next(forbidden());
        return;
      }
      next();
    };
  };
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npm test -- authorize-middleware`
Expected: PASS (3 tests).

- [ ] **Step 5: Verificación (sin commit por pedido del usuario)**

Run: `npm run typecheck`.

---

## Task 2: Repositorio del dashboard

**Files:**
- Create: `server/src/modules/dashboard/dashboard.repository.ts`
- Test: `server/tests/dashboard-repository.test.ts`

**Interfaces:**
- Produces:
  - `type HospitalConEstado = { id: string; nombre: string; activo: boolean }`
  - `type EventoFecha = { fecha: Date }`
  - `interface DashboardRepository { contarHospitalesActivos(): Promise<number>; contarUsuariosActivos(): Promise<number>; contarPacientesActivos(): Promise<number>; listarHospitalesConEstado(): Promise<HospitalConEstado[]>; listarRecientesUsuarios(limite: number): Promise<EventoFecha[]>; listarRecientesHospitales(limite: number): Promise<EventoFecha[]>; listarRecientesPacientes(limite: number): Promise<EventoFecha[]> }`
  - `createDashboardRepository(executor: Executor): DashboardRepository`

- [ ] **Step 1: Escribir el test que falla** (fake chainable)

```ts
import { describe, expect, it, vi } from 'vitest';

import type { Executor } from '../src/db.js';
import { createDashboardRepository } from '../src/modules/dashboard/dashboard.repository.js';

function buildFake(rows: unknown[]) {
  const limit = vi.fn(async () => rows);
  // orderBy debe ser "awaitable" (para listarHospitalesConEstado) y a la vez
  // exponer .limit() (para listarRecientes*).
  const orderBy = vi.fn(() => Object.assign(Promise.resolve(rows), { limit }));
  const chain: Record<string, unknown> = {};
  chain.where = vi.fn(async () => rows);
  chain.orderBy = orderBy;
  chain.limit = limit;
  chain.from = vi.fn(() => chain);
  const select = vi.fn(() => chain);
  return { executor: { select } as unknown as Executor, orderBy };
}

describe('dashboard repository', () => {
  it('devuelve 0 hospitales activos si no hay filas', async () => {
    const fake = buildFake([]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.contarHospitalesActivos()).resolves.toBe(0);
  });

  it('devuelve el total de usuarios activos', async () => {
    const fake = buildFake([{ total: 7 }]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.contarUsuariosActivos()).resolves.toBe(7);
  });

  it('mapea hospitales con activo según fecha_baja', async () => {
    const fake = buildFake([
      { id: 'h1', nombre: 'Central', fechaBaja: null },
      { id: 'h2', nombre: 'Sur', fechaBaja: new Date('2026-01-01') },
    ]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.listarHospitalesConEstado()).resolves.toEqual([
      { id: 'h1', nombre: 'Central', activo: true },
      { id: 'h2', nombre: 'Sur', activo: false },
    ]);
  });

  it('lista fechas recientes usando orderBy+limit', async () => {
    const fecha = new Date('2026-09-27T10:00:00Z');
    const fake = buildFake([{ fecha }]);
    const repo = createDashboardRepository(fake.executor);
    await expect(repo.listarRecientesUsuarios(5)).resolves.toEqual([{ fecha }]);
    expect(fake.orderBy).toHaveBeenCalledOnce();
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npm test -- dashboard-repository`
Expected: FAIL — módulo no encontrado.

- [ ] **Step 3: Implementar**

```ts
import { count, desc, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { hospital, paciente, usuario } from '../../db/schema/index.js';

export type HospitalConEstado = {
  id: string;
  nombre: string;
  activo: boolean;
};

export type EventoFecha = { fecha: Date };

export interface DashboardRepository {
  contarHospitalesActivos(): Promise<number>;
  contarUsuariosActivos(): Promise<number>;
  contarPacientesActivos(): Promise<number>;
  listarHospitalesConEstado(): Promise<HospitalConEstado[]>;
  listarRecientesUsuarios(limite: number): Promise<EventoFecha[]>;
  listarRecientesHospitales(limite: number): Promise<EventoFecha[]>;
  listarRecientesPacientes(limite: number): Promise<EventoFecha[]>;
}

async function contar(
  executor: Executor,
  tabla: typeof hospital | typeof usuario | typeof paciente,
): Promise<number> {
  const [row] = await executor
    .select({ total: count() })
    .from(tabla)
    .where(isNull(tabla.fechaBaja));
  return row?.total ?? 0;
}

export function createDashboardRepository(
  executor: Executor,
): DashboardRepository {
  return {
    contarHospitalesActivos: () => contar(executor, hospital),
    contarUsuariosActivos: () => contar(executor, usuario),
    contarPacientesActivos: () => contar(executor, paciente),

    async listarHospitalesConEstado() {
      const rows = await executor
        .select({
          id: hospital.id,
          nombre: hospital.nombre,
          fechaBaja: hospital.fechaBaja,
        })
        .from(hospital)
        .orderBy(hospital.nombre);
      return rows.map((row) => ({
        id: row.id,
        nombre: row.nombre,
        activo: row.fechaBaja === null,
      }));
    },

    listarRecientesUsuarios(limite) {
      return executor
        .select({ fecha: usuario.fechaAlta })
        .from(usuario)
        .orderBy(desc(usuario.fechaAlta))
        .limit(limite);
    },

    listarRecientesHospitales(limite) {
      return executor
        .select({ fecha: hospital.fechaAlta })
        .from(hospital)
        .orderBy(desc(hospital.fechaAlta))
        .limit(limite);
    },

    listarRecientesPacientes(limite) {
      return executor
        .select({ fecha: paciente.fechaAlta })
        .from(paciente)
        .orderBy(desc(paciente.fechaAlta))
        .limit(limite);
    },
  };
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npm test -- dashboard-repository`
Expected: PASS (4 tests).

---

## Task 3: Servicio del dashboard

**Files:**
- Create: `server/src/modules/dashboard/dashboard.service.ts`
- Test: `server/tests/dashboard-service.test.ts`

**Interfaces:**
- Consumes: `DashboardRepository` (Task 2).
- Produces:
  - `type ActividadTipo = 'usuario' | 'hospital' | 'paciente'`
  - `type DashboardResumen = { indicadores: { hospitalesActivos: number; usuariosActivos: number; pacientesActivos: number }; actividadReciente: { tipo: ActividadTipo; descripcion: string; fecha: string }[]; hospitales: HospitalConEstado[] }`
  - `createDashboardService(deps: { repository: DashboardRepository; actividadLimite?: number }): { getResumen(): Promise<DashboardResumen> }`

- [ ] **Step 1: Escribir el test que falla**

```ts
import { describe, expect, it, vi } from 'vitest';

import { createDashboardService } from '../src/modules/dashboard/dashboard.service.js';
import type { DashboardRepository } from '../src/modules/dashboard/dashboard.repository.js';

function buildRepo(
  overrides: Partial<DashboardRepository> = {},
): DashboardRepository {
  return {
    contarHospitalesActivos: vi.fn().mockResolvedValue(0),
    contarUsuariosActivos: vi.fn().mockResolvedValue(0),
    contarPacientesActivos: vi.fn().mockResolvedValue(0),
    listarHospitalesConEstado: vi.fn().mockResolvedValue([]),
    listarRecientesUsuarios: vi.fn().mockResolvedValue([]),
    listarRecientesHospitales: vi.fn().mockResolvedValue([]),
    listarRecientesPacientes: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

describe('dashboardService.getResumen', () => {
  it('compone indicadores, hospitales y actividad ordenada', async () => {
    const repo = buildRepo({
      contarHospitalesActivos: vi.fn().mockResolvedValue(2),
      contarUsuariosActivos: vi.fn().mockResolvedValue(10),
      contarPacientesActivos: vi.fn().mockResolvedValue(8),
      listarHospitalesConEstado: vi
        .fn()
        .mockResolvedValue([{ id: 'h1', nombre: 'Central', activo: true }]),
      listarRecientesUsuarios: vi
        .fn()
        .mockResolvedValue([{ fecha: new Date('2026-09-27T10:00:00Z') }]),
      listarRecientesHospitales: vi
        .fn()
        .mockResolvedValue([{ fecha: new Date('2026-09-27T12:00:00Z') }]),
      listarRecientesPacientes: vi.fn().mockResolvedValue([]),
    });
    const service = createDashboardService({
      repository: repo,
      actividadLimite: 5,
    });

    await expect(service.getResumen()).resolves.toEqual({
      indicadores: {
        hospitalesActivos: 2,
        usuariosActivos: 10,
        pacientesActivos: 8,
      },
      actividadReciente: [
        {
          tipo: 'hospital',
          descripcion: 'Hospital registrado',
          fecha: '2026-09-27T12:00:00.000Z',
        },
        {
          tipo: 'usuario',
          descripcion: 'Usuario creado',
          fecha: '2026-09-27T10:00:00.000Z',
        },
      ],
      hospitales: [{ id: 'h1', nombre: 'Central', activo: true }],
    });
  });

  it('devuelve actividad vacía si no hay eventos (Review Focus)', async () => {
    const service = createDashboardService({ repository: buildRepo() });
    await expect(service.getResumen()).resolves.toMatchObject({
      indicadores: {
        hospitalesActivos: 0,
        usuariosActivos: 0,
        pacientesActivos: 0,
      },
      actividadReciente: [],
      hospitales: [],
    });
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npm test -- dashboard-service`
Expected: FAIL — módulo no encontrado.

- [ ] **Step 3: Implementar**

```ts
import type {
  DashboardRepository,
  HospitalConEstado,
} from './dashboard.repository.js';

export type ActividadTipo = 'usuario' | 'hospital' | 'paciente';

export type ActividadReciente = {
  tipo: ActividadTipo;
  descripcion: string;
  fecha: string;
};

export type DashboardResumen = {
  indicadores: {
    hospitalesActivos: number;
    usuariosActivos: number;
    pacientesActivos: number;
  };
  actividadReciente: ActividadReciente[];
  hospitales: HospitalConEstado[];
};

export interface DashboardService {
  getResumen(): Promise<DashboardResumen>;
}

const DESCRIPCIONES: Record<ActividadTipo, string> = {
  usuario: 'Usuario creado',
  hospital: 'Hospital registrado',
  paciente: 'Paciente registrado',
};

export function createDashboardService({
  repository,
  actividadLimite = 5,
}: {
  repository: DashboardRepository;
  actividadLimite?: number;
}): DashboardService {
  return {
    async getResumen() {
      const [
        hospitalesActivos,
        usuariosActivos,
        pacientesActivos,
        hospitales,
        recientesUsuarios,
        recientesHospitales,
        recientesPacientes,
      ] = await Promise.all([
        repository.contarHospitalesActivos(),
        repository.contarUsuariosActivos(),
        repository.contarPacientesActivos(),
        repository.listarHospitalesConEstado(),
        repository.listarRecientesUsuarios(actividadLimite),
        repository.listarRecientesHospitales(actividadLimite),
        repository.listarRecientesPacientes(actividadLimite),
      ]);

      const eventos: ActividadReciente[] = [
        ...recientesUsuarios.map((e) => ({
          tipo: 'usuario' as const,
          descripcion: DESCRIPCIONES.usuario,
          fecha: e.fecha.toISOString(),
        })),
        ...recientesHospitales.map((e) => ({
          tipo: 'hospital' as const,
          descripcion: DESCRIPCIONES.hospital,
          fecha: e.fecha.toISOString(),
        })),
        ...recientesPacientes.map((e) => ({
          tipo: 'paciente' as const,
          descripcion: DESCRIPCIONES.paciente,
          fecha: e.fecha.toISOString(),
        })),
      ]
        .sort((a, b) => b.fecha.localeCompare(a.fecha))
        .slice(0, actividadLimite);

      return {
        indicadores: { hospitalesActivos, usuariosActivos, pacientesActivos },
        actividadReciente: eventos,
        hospitales,
      };
    },
  };
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npm test -- dashboard-service`
Expected: PASS (2 tests).

---

## Task 4: HTTP del dashboard (controller, routes, wiring)

**Files:**
- Create: `server/src/modules/dashboard/dashboard.controller.ts`
- Create: `server/src/modules/dashboard/dashboard.routes.ts`
- Create: `server/src/modules/dashboard/dashboard.dependencies.ts`
- Modify: `server/src/app.ts`
- Test: `server/tests/dashboard-routes.test.ts`

**Interfaces:**
- Consumes: `DashboardService` (Task 3), `createRequireGlobalRole` (Task 1), `authenticate` de `auth.dependencies`.
- Produces: `createDashboardRouter(service, authenticate, requireRole): Router`; `AppDependencies` gana `dashboardService?` y `dashboardRequireRole?`.

- [ ] **Step 1: Escribir el test que falla**

```ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { DashboardService } from '../src/modules/dashboard/dashboard.service.js';

const resumen = {
  indicadores: { hospitalesActivos: 1, usuariosActivos: 2, pacientesActivos: 3 },
  actividadReciente: [],
  hospitales: [],
};

function buildService(
  overrides: Partial<DashboardService> = {},
): DashboardService {
  return { getResumen: vi.fn().mockResolvedValue(resumen), ...overrides };
}
const pass = (
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction,
) => next();
const forbidden = (
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction,
) =>
  next(
    new AppError(
      403,
      'FORBIDDEN',
      'No tenés autorización para realizar esta operación.',
    ),
  );
const unauthorized = (
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction,
) => next(new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.'));

describe('GET /dashboard/resumen', () => {
  it('responde 200 con el resumen', async () => {
    const app = createApp({
      dashboardService: buildService(),
      authenticate: pass,
      dashboardRequireRole: pass,
    });
    const res = await request(app).get('/dashboard/resumen');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(resumen);
  });

  it('responde 403 sin rol SUPER_ADMIN', async () => {
    const app = createApp({
      dashboardService: buildService(),
      authenticate: pass,
      dashboardRequireRole: forbidden,
    });
    const res = await request(app).get('/dashboard/resumen');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('responde 401 sin token (Review Focus)', async () => {
    const app = createApp({
      dashboardService: buildService(),
      authenticate: unauthorized,
      dashboardRequireRole: pass,
    });
    const res = await request(app).get('/dashboard/resumen');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npm test -- dashboard-routes`
Expected: FAIL — no existe la ruta ni las dependencias.

- [ ] **Step 3: Implementar**

`dashboard.controller.ts`:

```ts
import type { Request, Response } from 'express';

import type { DashboardService } from './dashboard.service.js';

export function createDashboardController(service: DashboardService) {
  return {
    async resumen(_req: Request, res: Response): Promise<void> {
      const resumen = await service.getResumen();
      res.json(resumen);
    },
  };
}
```

`dashboard.routes.ts`:

```ts
import { Router, type RequestHandler } from 'express';

import { createDashboardController } from './dashboard.controller.js';
import type { DashboardService } from './dashboard.service.js';

export function createDashboardRouter(
  service: DashboardService,
  authenticate: RequestHandler,
  requireRole: RequestHandler,
): Router {
  const controller = createDashboardController(service);
  const router = Router();

  router.get('/resumen', authenticate, requireRole, controller.resumen);

  return router;
}
```

`dashboard.dependencies.ts`:

```ts
import { db } from '../../db.js';
import { authenticate } from '../auth/auth.dependencies.js';
import { createRequireGlobalRole } from '../../middleware/authorize.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createDashboardRepository } from './dashboard.repository.js';
import { createDashboardService } from './dashboard.service.js';

export const dashboardService = createDashboardService({
  repository: createDashboardRepository(db),
});

export const dashboardRequireRole = createRequireGlobalRole(
  createUsuarioRolRepository(db),
)([ROLES.SUPER_ADMIN]);

export { authenticate };
```

`app.ts` (modificar):

```ts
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
  // …
  app.use('/auth', createAuthRouter(authService, authenticate));
  app.use(
    '/dashboard',
    createDashboardRouter(dashboardService, authenticate, dashboardRequireRole),
  );
  app.use(errorHandler);
  return app;
}
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npm test -- dashboard-routes` → PASS (3 tests).
Run: `npm test` → toda la suite pasa.

---

## Task 5: Script de seed SUPER_ADMIN

**Files:**
- Create: `server/src/db/seed-super-admin.ts`
- Modify: `server/package.json` (script), `server/.env.example`
- Test: `server/tests/seed-super-admin.test.ts`

**Interfaces:**
- Consumes: `UsuarioRepository.buscarPorEmailConCredenciales`, `UsuarioRolRepository.listarAsignacionesActivas`/`asignar`, `RolRepository.buscarPorNombre`.
- Produces: `runSeedSuperAdmin(deps): Promise<'assigned' | 'already-assigned' | 'user-not-found' | 'role-not-found'>`.

- [ ] **Step 1: Escribir el test que falla**

```ts
import { describe, expect, it, vi } from 'vitest';

import { runSeedSuperAdmin } from '../src/db/seed-super-admin.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';

function deps(
  overrides: {
    usuario?: Partial<UsuarioRepository>;
    usuarioRol?: Partial<UsuarioRolRepository>;
    rol?: Partial<RolRepository>;
  } = {},
) {
  const usuario = {
    buscarPorEmailConCredenciales: vi
      .fn()
      .mockResolvedValue({ id: 'u1', fechaBaja: null }),
    ...overrides.usuario,
  } as unknown as UsuarioRepository;
  const usuarioRol = {
    listarAsignacionesActivas: vi.fn().mockResolvedValue([]),
    asignar: vi.fn().mockResolvedValue(undefined),
    ...overrides.usuarioRol,
  } as unknown as UsuarioRolRepository;
  const rol = {
    buscarPorNombre: vi.fn().mockResolvedValue({ id: 'rol-super' }),
    ...overrides.rol,
  } as unknown as RolRepository;
  return { usuario, usuarioRol, rol };
}

describe('runSeedSuperAdmin', () => {
  it('asigna SUPER_ADMIN global', async () => {
    const d = deps();
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('assigned');
    expect(d.usuarioRol.asignar).toHaveBeenCalledWith({
      idUsuario: 'u1',
      idRol: 'rol-super',
      idHospital: null,
    });
  });

  it('es idempotente si ya tiene SUPER_ADMIN global (Review Focus)', async () => {
    const d = deps({
      usuarioRol: {
        listarAsignacionesActivas: vi
          .fn()
          .mockResolvedValue([
            { idRol: 'rol-super', rolNombre: 'SUPER_ADMIN', idHospital: null },
          ]),
      },
    });
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('already-assigned');
    expect(d.usuarioRol.asignar).not.toHaveBeenCalled();
  });

  it('no escribe si el usuario no existe (Review Focus)', async () => {
    const d = deps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(undefined),
      },
    });
    await expect(
      runSeedSuperAdmin({ email: 'nadie@curita.com', ...d }),
    ).resolves.toBe('user-not-found');
    expect(d.usuarioRol.asignar).not.toHaveBeenCalled();
  });

  it('informa si el rol SUPER_ADMIN no está sembrado', async () => {
    const d = deps({
      rol: { buscarPorNombre: vi.fn().mockResolvedValue(undefined) },
    });
    await expect(
      runSeedSuperAdmin({ email: 'admin@curita.com', ...d }),
    ).resolves.toBe('role-not-found');
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npm test -- seed-super-admin`
Expected: FAIL — módulo no encontrado.

- [ ] **Step 3: Implementar** (`server/src/db/seed-super-admin.ts`)

```ts
import { db, pool } from '../db.js';
import { ROLES } from '../modules/rol/rol.constants.js';
import {
  createRolRepository,
  type RolRepository,
} from '../modules/rol/rol.repository.js';
import {
  createUsuarioRolRepository,
  type UsuarioRolRepository,
} from '../modules/usuario/usuarioRol.repository.js';
import {
  createUsuarioRepository,
  type UsuarioRepository,
} from '../modules/usuario/usuario.repository.js';

type UsuarioLookup = Pick<UsuarioRepository, 'buscarPorEmailConCredenciales'>;

export type SeedSuperAdminResult =
  | 'assigned'
  | 'already-assigned'
  | 'user-not-found'
  | 'role-not-found';

export async function runSeedSuperAdmin({
  email,
  usuario,
  usuarioRol,
  rol,
}: {
  email: string;
  usuario: UsuarioLookup;
  usuarioRol: UsuarioRolRepository;
  rol: RolRepository;
}): Promise<SeedSuperAdminResult> {
  const encontrado = await usuario.buscarPorEmailConCredenciales(email);
  if (!encontrado || encontrado.fechaBaja !== null) {
    return 'user-not-found';
  }

  const asignaciones = await usuarioRol.listarAsignacionesActivas(encontrado.id);
  const yaEsSuper = asignaciones.some(
    (a) => a.rolNombre === ROLES.SUPER_ADMIN && a.idHospital === null,
  );
  if (yaEsSuper) {
    return 'already-assigned';
  }

  const rolSuper = await rol.buscarPorNombre(ROLES.SUPER_ADMIN);
  if (!rolSuper) {
    return 'role-not-found';
  }

  await usuarioRol.asignar({
    idUsuario: encontrado.id,
    idRol: rolSuper.id,
    idHospital: null,
  });
  return 'assigned';
}

async function main(): Promise<void> {
  const email = process.env.SUPER_ADMIN_EMAIL?.trim();
  if (!email) {
    console.error('Falta la variable SUPER_ADMIN_EMAIL.');
    process.exitCode = 1;
    return;
  }
  const resultado = await runSeedSuperAdmin({
    email,
    usuario: createUsuarioRepository(db),
    usuarioRol: createUsuarioRolRepository(db),
    rol: createRolRepository(db),
  });
  const mensajes: Record<SeedSuperAdminResult, string> = {
    assigned: `SUPER_ADMIN asignado a ${email}.`,
    'already-assigned': `${email} ya tiene SUPER_ADMIN global.`,
    'user-not-found': `No existe un usuario activo con ${email}.`,
    'role-not-found': 'El rol SUPER_ADMIN no está sembrado.',
  };
  console.log(mensajes[resultado]);
  if (resultado === 'user-not-found' || resultado === 'role-not-found') {
    process.exitCode = 1;
  }
}

if (process.argv[1]?.endsWith('seed-super-admin.ts')) {
  main()
    .catch((error: unknown) => {
      console.error('Error al sembrar SUPER_ADMIN:', error);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
```

`server/package.json` (agregar script):

```json
"db:seed:super-admin": "tsx src/db/seed-super-admin.ts",
```

`server/.env.example` (agregar):

```text
SUPER_ADMIN_EMAIL=
```

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npm test -- seed-super-admin` → PASS (4 tests).
Run: `npm run typecheck` → sin errores.

---

## Task 6: Capa de datos del dashboard (client)

**Files:**
- Create: `client/src/types/dashboard.ts`
- Create: `client/src/services/dashboard.service.ts`
- Create: `client/src/hooks/useDashboardResumen.ts`

**Interfaces:**
- Produces: `DashboardResumen`, `getDashboardResumen()`, `useDashboardResumen()`.

- [ ] **Step 1: Tipos**

```ts
export type ActividadTipo = 'usuario' | 'hospital' | 'paciente';

export type DashboardIndicadores = {
  hospitalesActivos: number;
  usuariosActivos: number;
  pacientesActivos: number;
};

export type ActividadReciente = {
  tipo: ActividadTipo;
  descripcion: string;
  fecha: string;
};

export type DashboardHospital = {
  id: string;
  nombre: string;
  activo: boolean;
};

export type DashboardResumen = {
  indicadores: DashboardIndicadores;
  actividadReciente: ActividadReciente[];
  hospitales: DashboardHospital[];
};
```

- [ ] **Step 2: Servicio**

```ts
import { apiFetch } from '@/lib/http';
import type { DashboardResumen } from '@/types/dashboard';

export function getDashboardResumen(): Promise<DashboardResumen> {
  return apiFetch<DashboardResumen>('/dashboard/resumen');
}
```

- [ ] **Step 3: Hook**

```ts
import { useQuery } from '@tanstack/react-query';

import { getDashboardResumen } from '@/services/dashboard.service';
import type { DashboardResumen } from '@/types/dashboard';

export function useDashboardResumen() {
  return useQuery<DashboardResumen, Error>({
    queryKey: ['dashboard', 'resumen'],
    queryFn: getDashboardResumen,
    retry: false,
  });
}
```

- [ ] **Step 4: Verificar**

Run: `npm run typecheck` (desde `client`) → sin errores.

---

## Task 7: Config de navegación y Sidebar

**Files:**
- Create: `client/src/lib/dashboard-nav.ts`
- Create: `client/src/components/dashboard/Sidebar.tsx`
- Create: `client/src/stories/DashboardSidebar.stories.tsx`

**Interfaces:**
- Produces: `NAV_GROUPS: NavGroup[]`, `labelForPath(pathname): string`, `<Sidebar/>`.

- [ ] **Step 1: Config**

```ts
import {
  Building2,
  LayoutDashboard,
  Pill,
  ScrollText,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = { label: string; to: string; icon: LucideIcon };
export type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'General',
    items: [{ label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Gestión',
    items: [
      { label: 'Hospitales', to: '/dashboard/hospitales', icon: Building2 },
      { label: 'Usuarios', to: '/dashboard/usuarios', icon: Users },
      { label: 'Roles y permisos', to: '/dashboard/roles', icon: ShieldCheck },
    ],
  },
  {
    title: 'Operación',
    items: [
      { label: 'Pacientes', to: '/dashboard/pacientes', icon: UserRound },
      {
        label: 'Profesionales',
        to: '/dashboard/profesionales',
        icon: Stethoscope,
      },
      { label: 'Farmacia', to: '/dashboard/farmacia', icon: Pill },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { label: 'Auditoría', to: '/dashboard/auditoria', icon: ScrollText },
      { label: 'Configuración', to: '/dashboard/configuracion', icon: Settings },
    ],
  },
];

export function labelForPath(pathname: string): string {
  if (pathname === '/dashboard' || pathname === '/dashboard/') {
    return 'Dashboard';
  }
  const match = NAV_GROUPS.flatMap((grupo) => grupo.items).find(
    (item) => item.to === pathname,
  );
  return match?.label ?? 'Dashboard';
}
```

- [ ] **Step 2: Sidebar**

```tsx
import { HeartPulse } from 'lucide-react';
import { NavLink } from 'react-router';

import { NAV_GROUPS } from '@/lib/dashboard-nav';

export function SidebarHeader() {
  return (
    <div className="flex items-center gap-2 px-4 py-5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary-dark text-primary-light">
        <HeartPulse className="size-5" aria-hidden="true" />
      </span>
      <span className="text-lg font-semibold tracking-tight">Curita</span>
    </div>
  );
}

export function SidebarNavigation() {
  return (
    <nav aria-label="Administración" className="flex-1 space-y-4 px-2">
      {NAV_GROUPS.map((grupo) => (
        <div key={grupo.title}>
          <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-primary-dark/50 uppercase">
            {grupo.title}
          </p>
          <ul className="space-y-1">
            {grupo.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/dashboard'}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-primary-dark text-pure-white'
                        : 'text-primary-dark/80 hover:bg-primary-lighter'
                    }`
                  }
                >
                  <item.icon className="size-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SidebarFooter() {
  return (
    <div className="border-t border-border px-4 py-3 text-xs text-primary-dark/60">
      Curita · Administración
    </div>
  );
}

export function Sidebar() {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-pure-white lg:flex">
      <SidebarHeader />
      <SidebarNavigation />
      <SidebarFooter />
    </aside>
  );
}
```

- [ ] **Step 3: Story** (`client/src/stories/DashboardSidebar.stories.tsx`)

```tsx
import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';

import { Sidebar } from '@/components/dashboard/Sidebar';

const meta = {
  title: 'Dashboard/Sidebar',
  component: Sidebar,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <MemoryRouter initialEntries={['/dashboard/usuarios']}>
        <Story />
      </MemoryRouter>
    ),
  ],
  tags: ['autodocs'],
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {};
```

- [ ] **Step 4: Verificar**

Run: `npm run typecheck` y `npm run lint` (client) → sin errores.

---

## Task 8: AsyncState (loading/empty/error/success)

**Files:**
- Create: `client/src/components/dashboard/AsyncState.tsx`
- Create: `client/src/stories/AsyncState.stories.tsx`

**Interfaces:**
- Produces: `<AsyncState isLoading isError isEmpty emptyMessage errorMessage onRetry>{children}</AsyncState>`.

- [ ] **Step 1: Implementar**

```tsx
import { Button, Spinner } from '@heroui/react';
import type { ReactNode } from 'react';

type Props = {
  isLoading: boolean;
  isError: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  errorMessage?: string;
  onRetry?: () => void;
  children: ReactNode;
};

export function AsyncState({
  isLoading,
  isError,
  isEmpty = false,
  emptyMessage = 'No hay información para mostrar.',
  errorMessage = 'No se pudo completar la operación.',
  onRetry,
  children,
}: Props) {
  if (isLoading) {
    return (
      <div className="flex min-h-40 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="flex min-h-40 flex-col items-center justify-center gap-3 rounded-lg border border-border bg-pure-white p-6 text-center"
      >
        <p className="text-sm text-red-600">{errorMessage}</p>
        {onRetry ? (
          <Button variant="secondary" size="sm" onPress={onRetry}>
            Reintentar
          </Button>
        ) : null}
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="flex min-h-40 items-center justify-center rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
        {emptyMessage}
      </div>
    );
  }

  return <>{children}</>;
}
```

- [ ] **Step 2: Story** (`client/src/stories/AsyncState.stories.tsx`)

```tsx
import type { Meta, StoryObj } from '@storybook/react-vite';

import { AsyncState } from '@/components/dashboard/AsyncState';

const meta = {
  title: 'Dashboard/AsyncState',
  component: AsyncState,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
} satisfies Meta<typeof AsyncState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Cargando: Story = {
  args: { isLoading: true, isError: false, children: null },
};

export const Error: Story = {
  args: { isLoading: false, isError: true, children: null },
};

export const Vacio: Story = {
  args: { isLoading: false, isError: false, isEmpty: true, children: null },
};

export const Exito: Story = {
  args: {
    isLoading: false,
    isError: false,
    children: <p>Contenido cargado.</p>,
  },
};
```

- [ ] **Step 3: Verificar**

Run: `npm run typecheck` y `npm run lint` → sin errores.

---

## Task 9: UserMenu + DashboardHeader

**Files:**
- Create: `client/src/components/dashboard/UserMenu.tsx`
- Create: `client/src/components/dashboard/DashboardHeader.tsx`
- Create: `client/src/stories/DashboardHeader.stories.tsx`

**Interfaces:**
- Produces:
  - `UserMenu({ persona, rolLabel, onSignOut })` presentacional; usa HeroUI `Dropdown`.
  - `DashboardHeader({ persona, rolLabel, onSignOut })`; breadcrumbs vía `useLocation` + `labelForPath`.

- [ ] **Step 1: UserMenu**

```tsx
import { Button, Chip, Dropdown, Label } from '@heroui/react';
import { LogOut, Settings, UserRound } from 'lucide-react';
import { useNavigate } from 'react-router';

type Props = {
  persona: { nombre: string; apellido: string; email: string | null };
  rolLabel: string | null;
  onSignOut: () => void;
};

export function UserMenu({ persona, rolLabel, onSignOut }: Props) {
  const navigate = useNavigate();

  return (
    <Dropdown>
      <Button variant="ghost" size="sm" className="gap-2">
        <UserRound className="size-4" aria-hidden="true" />
        <span className="text-sm font-medium">{persona.nombre}</span>
      </Button>
      <Dropdown.Popover className="min-w-64">
        <div className="border-b border-border px-3 py-2">
          <p className="text-sm font-medium">
            {persona.nombre} {persona.apellido}
          </p>
          <p className="text-xs text-primary-dark/60">{persona.email}</p>
          {rolLabel ? (
            <Chip size="sm" className="mt-1">
              {rolLabel}
            </Chip>
          ) : null}
        </div>
        <Dropdown.Menu
          onAction={(key) => {
            if (key === 'cuenta') {
              navigate('/dashboard/configuracion');
            }
            if (key === 'salir') {
              onSignOut();
            }
          }}
        >
          <Dropdown.Item id="cuenta" textValue="Configuración de la cuenta">
            <Settings className="size-4" aria-hidden="true" />
            <Label>Configuración de la cuenta</Label>
          </Dropdown.Item>
          <Dropdown.Item id="salir" textValue="Cerrar sesión" variant="danger">
            <LogOut className="size-4" aria-hidden="true" />
            <Label>Cerrar sesión</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}
```

- [ ] **Step 2: DashboardHeader**

```tsx
import { ChevronRight } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import { UserMenu } from '@/components/dashboard/UserMenu';
import { labelForPath } from '@/lib/dashboard-nav';

type Props = {
  persona: { nombre: string; apellido: string; email: string | null };
  rolLabel: string | null;
  onSignOut: () => void;
};

export function DashboardHeader({ persona, rolLabel, onSignOut }: Props) {
  const { pathname } = useLocation();
  const actual = labelForPath(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-pure-white/85 px-6 backdrop-blur">
      <nav aria-label="Ubicación" className="flex items-center gap-1 text-sm">
        <Link
          to="/dashboard"
          className="font-medium text-primary-dark/70 hover:text-darkest-primary"
        >
          Curita
        </Link>
        <ChevronRight className="size-4 text-primary-dark/40" aria-hidden="true" />
        <span className="font-semibold text-darkest-primary">{actual}</span>
      </nav>
      <UserMenu persona={persona} rolLabel={rolLabel} onSignOut={onSignOut} />
    </header>
  );
}
```

- [ ] **Step 3: Story**

```tsx
import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';

const meta = {
  title: 'Dashboard/Header',
  component: DashboardHeader,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <MemoryRouter initialEntries={['/dashboard/usuarios']}>
        <Story />
      </MemoryRouter>
    ),
  ],
  args: {
    persona: { nombre: 'Ana', apellido: 'Pérez', email: 'ana@curita.com' },
    rolLabel: 'SUPER_ADMIN',
    onSignOut: () => {},
  },
  tags: ['autodocs'],
} satisfies Meta<typeof DashboardHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {};
```

- [ ] **Step 4: Verificar**

Run: `npm run typecheck`, `npm run lint` → sin errores. Verificar en Storybook que el Dropdown abre y muestra rol/logout.

---

## Task 10: SectionPlaceholder + DashboardLayout

**Files:**
- Create: `client/src/components/dashboard/SectionPlaceholder.tsx`
- Create: `client/src/components/dashboard/DashboardLayout.tsx`

**Interfaces:**
- Consumes: `Sidebar`, `DashboardHeader`, `useAuth`.
- Produces: `<SectionPlaceholder title description/>`; `<DashboardLayout/>` que renderiza `Sidebar + DashboardHeader + <Outlet/>`.

- [ ] **Step 1: SectionPlaceholder**

```tsx
type Props = { title: string; description: string };

export function SectionPlaceholder({ title, description }: Props) {
  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm text-primary-dark/60">{description}</p>
      </header>
      <div className="flex min-h-40 items-center justify-center rounded-lg border border-dashed border-border bg-pure-white p-6 text-center text-sm text-primary-dark/60">
        Sección en construcción.
      </div>
    </section>
  );
}
```

- [ ] **Step 2: DashboardLayout**

```tsx
import { Outlet, useNavigate } from 'react-router';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { useAuth } from '@/context/AuthContext';

const SUPER_ADMIN = 'SUPER_ADMIN';

export function DashboardLayout() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = () => {
    signOut();
    navigate('/auth/sign-in', { replace: true });
  };

  const persona = session?.persona ?? {
    nombre: 'Usuario',
    apellido: '',
    email: null,
  };
  const rolLabel = session?.roles.some((rol) => rol.nombre === SUPER_ADMIN)
    ? SUPER_ADMIN
    : null;

  return (
    <div className="flex min-h-screen bg-pale-grey text-darkest-primary">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader
          persona={persona}
          rolLabel={rolLabel}
          onSignOut={handleSignOut}
        />
        <main className="flex-1 p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verificar**

Run: `npm run typecheck`, `npm run lint` → sin errores.

---

## Task 11: Rutas anidadas + vista de resumen

**Files:**
- Create: `client/src/pages/dashboard/DashboardOverview.tsx`
- Modify: `client/src/routes/AppRoutes.tsx`
- Delete: `client/src/pages/dashboard/Dashboard.tsx`

**Interfaces:**
- Consumes: `useDashboardResumen`, `AsyncState`, `SectionPlaceholder`, `DashboardLayout`.
- Produces: rutas del sidebar.

- [ ] **Step 1: DashboardOverview**

```tsx
import { Card, Chip } from '@heroui/react';

import { AsyncState } from '@/components/dashboard/AsyncState';
import { useDashboardResumen } from '@/hooks/useDashboardResumen';

const INDICADORES = [
  { key: 'hospitalesActivos', label: 'Hospitales' },
  { key: 'usuariosActivos', label: 'Usuarios' },
  { key: 'pacientesActivos', label: 'Pacientes' },
] as const;

function DashboardOverview() {
  const { data, isPending, isError, refetch } = useDashboardResumen();
  const sinDatos =
    data !== undefined &&
    data.hospitales.length === 0 &&
    data.actividadReciente.length === 0;

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-primary-dark/60">
          Resumen general del sistema
        </p>
      </header>

      <AsyncState
        isLoading={isPending}
        isError={isError}
        isEmpty={sinDatos}
        emptyMessage="Todavía no hay información registrada en el sistema."
        onRetry={() => void refetch()}
      >
        {data ? (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              {INDICADORES.map((indicador) => (
                <Card key={indicador.key}>
                  <Card.Content>
                    <p className="text-sm text-primary-dark/60">
                      {indicador.label}
                    </p>
                    <p className="text-3xl font-semibold">
                      {data.indicadores[indicador.key]}
                    </p>
                  </Card.Content>
                </Card>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <Card.Header>
                  <Card.Title>Actividad reciente</Card.Title>
                </Card.Header>
                <Card.Content className="space-y-2 text-sm">
                  {data.actividadReciente.length === 0 ? (
                    <p className="text-primary-dark/60">Sin actividad reciente.</p>
                  ) : (
                    data.actividadReciente.map((evento, index) => (
                      <div
                        key={`${evento.tipo}-${evento.fecha}-${index}`}
                        className="flex items-center justify-between border-b border-border py-2 last:border-0"
                      >
                        <span>{evento.descripcion}</span>
                        <span className="text-xs text-primary-dark/50">
                          {new Date(evento.fecha).toLocaleDateString('es-AR')}
                        </span>
                      </div>
                    ))
                  )}
                </Card.Content>
              </Card>

              <Card>
                <Card.Header>
                  <Card.Title>Estado de hospitales</Card.Title>
                </Card.Header>
                <Card.Content className="space-y-2 text-sm">
                  {data.hospitales.length === 0 ? (
                    <p className="text-primary-dark/60">
                      Sin hospitales registrados.
                    </p>
                  ) : (
                    data.hospitales.map((hospital) => (
                      <div
                        key={hospital.id}
                        className="flex items-center justify-between border-b border-border py-2 last:border-0"
                      >
                        <span>{hospital.nombre}</span>
                        <Chip size="sm">
                          {hospital.activo ? 'Activo' : 'Dado de baja'}
                        </Chip>
                      </div>
                    ))
                  )}
                </Card.Content>
              </Card>
            </div>
          </div>
        ) : null}
      </AsyncState>
    </section>
  );
}

export default DashboardOverview;
```

- [ ] **Step 2: Modificar AppRoutes**

```tsx
import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { SectionPlaceholder } from '@/components/dashboard/SectionPlaceholder';
import DashboardOverview from '@/pages/dashboard/DashboardOverview';

// dentro de <Route element={<RequireAuth />}>
<Route element={<RequireArea area="dashboard" />}>
  <Route path="/dashboard" element={<DashboardLayout />}>
    <Route index element={<DashboardOverview />} />
    <Route
      path="hospitales"
      element={
        <SectionPlaceholder
          title="Hospitales"
          description="Gestión global de hospitales."
        />
      }
    />
    <Route
      path="usuarios"
      element={
        <SectionPlaceholder
          title="Usuarios"
          description="Gestión global de usuarios."
        />
      }
    />
    <Route
      path="roles"
      element={
        <SectionPlaceholder
          title="Roles y permisos"
          description="Administración de roles y permisos."
        />
      }
    />
    <Route
      path="pacientes"
      element={
        <SectionPlaceholder
          title="Pacientes"
          description="Consulta global de pacientes."
        />
      }
    />
    <Route
      path="profesionales"
      element={
        <SectionPlaceholder
          title="Profesionales"
          description="Gestión de profesionales de la salud."
        />
      }
    />
    <Route
      path="farmacia"
      element={
        <SectionPlaceholder
          title="Farmacia"
          description="Gestión de farmacia."
        />
      }
    />
    <Route
      path="auditoria"
      element={
        <SectionPlaceholder
          title="Auditoría"
          description="Registro de auditoría del sistema."
        />
      }
    />
    <Route
      path="configuracion"
      element={
        <SectionPlaceholder
          title="Configuración"
          description="Configuración del sistema."
        />
      }
    />
  </Route>
</Route>
```

Eliminar el import de `Dashboard` y el archivo `client/src/pages/dashboard/Dashboard.tsx`.

- [ ] **Step 3: Verificar**

Run: `npm run typecheck`, `npm run lint`, `npm run build` (client) → sin errores.
Prueba manual: `SUPER_ADMIN` ve el shell y el resumen real; navegar entre secciones mantiene sidebar/header; item activo resaltado; cerrar sesión redirige a `/auth/sign-in`; un no-super es redirigido.

---

## Task 12: Verificación final

- [ ] **Step 1: Server**

Run (desde `server`): `npm run lint && npm run typecheck && npm test && npm run format:check`
Expected: todo verde.

- [ ] **Step 2: Client**

Run (desde `client`): `npm run lint && npm run typecheck && npm run build && npm run format:check`
Expected: todo verde.

- [ ] **Step 3: E2E manual con SUPER_ADMIN**

```bash
docker compose up -d db
# server
npm run db:migrate && npm run db:seed
SUPER_ADMIN_EMAIL=tu-usuario@curita.com npm run db:seed:super-admin
```
Luego levantar server+client, iniciar sesión y validar CA-01…CA-11.

---

## Self-review (cobertura spec)

- CA-01/04/05 → Task 10+11; CA-02 → Task 1+4; CA-03 → Task 7; CA-06/07 → Task 9+10; CA-08 → Task 2+3+4+11; CA-09/10 → Task 8+11; CA-11 → Task 5.
