# Inicio de sesión (sign-in) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar el inicio de sesión con JWT, la consulta del usuario autenticado, la autorización por rol/permisos/hospital, los guards de ruta y el cierre de sesión.

**Architecture:** El server emite un JWT HS256 (`jose`) con `sub` = id de usuario; `requireAuth` revalida firma + cuenta activa en cada request y deja `res.locals.auth`. `GET /auth/me` compone persona, roles, permisos y hospitales desde repositorios de solo lectura. El client guarda el token en `localStorage`, lo inyecta en `apiFetch` y resuelve el destino con `resolveLanding(me)`; guards de React Router protegen las áreas. Sin migraciones.

**Tech Stack:** Node.js, Express 5, TypeScript (ESM, NodeNext), Drizzle ORM, PostgreSQL 17, Zod v4, argon2, `jose`, Vitest + supertest + `@faker-js/faker`; React 19, React Router 8, TanStack Query 5, HeroUI v3, Tailwind v4, Storybook 10.

**Spec:** `docs/specs/003-sign-in.md` · **Flujo:** `docs/flows/003-sign-in.md`

## Global Constraints

- TypeScript `strict` en todos los paquetes.
- Imports relativos en `server` terminan en `.js` (NodeNext); en `client` usar el alias `@/*`.
- `verbatimModuleSyntax` activo: usar `import type` para tipos.
- Code identifiers en inglés; copy, docs y nombres de tabla/columna en español `snake_case`.
- No importar Express en `services` ni `repositories`.
- Prettier: single quotes, semicolons, trailing commas. Correr `npm run format` por paquete.
- Conventional Commits; scope = paquete (`server`, `client`).
- Tests de `server`: Vitest + supertest, `server/tests/**/*.test.ts`; sin Postgres real (repos fake).
- `client` no agrega runner de tests: verificar con `npm run lint` + `npm run typecheck` + stories.
- JWT HS256, claims `sub`/`iat`/`exp`, TTL 8h. Roles/permisos/hospitales **nunca** en el token.
- `usuario.fecha_baja` no nula ⇒ cuenta inactiva (cubre "dada de baja" y "deshabilitada").
- Login: `401 INVALID_CREDENTIALS` genérico para todo fallo. Sesión ausente/inválida: `401 UNAUTHENTICATED`. Rol/hospital no autorizado: `403 FORBIDDEN`.
- Shape de `GET /auth/me`: `{ usuario: { id, personaId }, persona: { id, nombre, apellido, email }, roles: [{ id, nombre, idHospital }], permisos: string[], hospitales: [{ id, nombre, roles: string[] }] }`.
- Rutas (literal CA08): `/portal` = PACIENTE; `/portal/:hospitalId` = staff; `/portal/select` = selector; `/dashboard` = SUPER_ADMIN; `/sin-acceso`.
- Precedencia de landing: `SUPER_ADMIN` global → `/dashboard`; ≥1 hospital → 1 ⇒ `/portal/:id`, ≥2 ⇒ `/portal/select`; `PACIENTE` global → `/portal`; si no → `/sin-acceso`.
- Sin migraciones de base de datos.

## Review Focus

- **Oráculo de timing/existencia:** un email inexistente debe ejecutar igualmente `argon2.verify` con un hash dummy y devolver un `401` idéntico (status, código y mensaje) al de contraseña incorrecta. Test en Task 4 (`signIn`, email inexistente) y Task 7 (ruta).
- **Cuenta inactiva con contraseña correcta:** debe devolver el mismo `401 INVALID_CREDENTIALS`, no `403` ni un mensaje distinto. Test en Task 4 (`signIn`, cuenta inactiva).
- **Hospital manipulado en la URL:** `/portal/{id}` con un `id` fuera de `me.hospitales` debe redirigir, y `requireHospitalAccess` debe responder `403` con independencia de la URL. Tests en Task 6 (middleware) y Task 14 (guard).
- **Token expirado o inválido:** `verify` rechaza, `requireAuth` responde `401 UNAUTHENTICATED` y el client limpia el token y va a sign-in. Tests en Task 1 (expiración), Task 6 (inválido) y Task 11 (limpieza en el client).
- **Fuga de credenciales:** ni `POST /auth/sign-in` ni `GET /auth/me` deben incluir `password`/`password_hash`. Tests en Task 5 y Task 7.

## File Structure

**Server**

- Create: `server/src/lib/jwt.ts` — `TokenService` (firma/verificación HS256) y `durationToSeconds`.
- Modify: `server/src/env.ts` — `JWT_SECRET` y `JWT_EXPIRES_IN`.
- Modify: `server/src/modules/auth/auth.schemas.ts` — `signInSchema`.
- Modify: `server/src/modules/usuario/usuario.repository.ts` — lecturas con credenciales / activo.
- Modify: `server/src/modules/usuario/usuarioRol.repository.ts` — `listarAsignacionesActivas`.
- Create: `server/src/modules/usuario/usuarioPermiso.repository.ts` — permisos directos.
- Create: `server/src/modules/permiso/permiso.repository.ts` — permisos por rol.
- Create: `server/src/modules/hospital/hospital.repository.ts` — hospitales por ids.
- Modify: `server/src/modules/auth/auth.service.ts` — `signIn` y `getSession`.
- Create: `server/src/middleware/authenticate.ts` — `requireAuth`.
- Create: `server/src/middleware/authorize.ts` — `requireRole` / `requireHospitalAccess`.
- Modify: `server/src/modules/auth/auth.controller.ts` — `signIn`, `me`.
- Modify: `server/src/modules/auth/auth.routes.ts` — `POST /sign-in`, `GET /me`.
- Modify: `server/src/app.ts` — inyecta `authenticate` y lo monta.
- Modify: `server/src/modules/auth/auth.dependencies.ts` — repos de lectura, token service y `authenticate`.
- Modify: `server/src/middleware/error-handler.ts` — mensaje `500` neutral.
- Modify: `server/.env.example` — `JWT_SECRET`, `JWT_EXPIRES_IN`.
- Tests: `server/tests/jwt.test.ts`, `server/tests/auth-sign-in-schema.test.ts`, `server/tests/auth-repositories.test.ts`, `server/tests/middleware-auth.test.ts`, `server/tests/auth-routes.test.ts` (mod), `server/tests/auth-service.test.ts` (mod), `server/tests/error-handler.test.ts` (mod).

**Client**

- Modify: `client/src/types/auth.ts` — tipos de sesión.
- Create: `client/src/lib/auth-token.ts` — token en `localStorage`.
- Modify: `client/src/lib/http.ts` — header `Authorization`.
- Modify: `client/src/lib/validation/signUp.ts` — exporta `EMAIL_PATTERN`.
- Create: `client/src/lib/validation/signIn.ts` — validación de campos obligatorios.
- Create: `client/src/lib/landing.ts` — `resolveLanding`.
- Modify: `client/src/services/auth.service.ts` — `signIn`, `getMe`.
- Create: `client/src/hooks/useSignIn.ts`, `client/src/hooks/useMe.ts`.
- Create: `client/src/context/AuthContext.tsx` — estado de sesión + `signIn`/`signOut`.
- Create: `client/src/routes/guards.tsx` — `RequireAuth`, `RequireGuest`, `RequireArea`, `HospitalGuard`.
- Modify: `client/src/routes/AppRoutes.tsx` — árbol de rutas.
- Create: `client/src/components/auth/SignInForm.tsx` — formulario presentacional.
- Create: `client/src/components/SessionPanel.tsx` — resumen de sesión + logout.
- Modify: `client/src/pages/auth/SignIn.tsx` — página real.
- Modify: `client/src/pages/Home.tsx` — acceso a login.
- Create: `client/src/pages/portal/PatientPortal.tsx`, `HospitalPortal.tsx`, `HospitalSelect.tsx`.
- Create: `client/src/pages/dashboard/Dashboard.tsx`, `client/src/pages/SinAcceso.tsx`.
- Create: `client/src/stories/SignInForm.stories.tsx`.
- Modify: `client/src/main.tsx` — `<AuthProvider>`.

---

### Task 1: Token service JWT + env

**Files:**

- Create: `server/src/lib/jwt.ts`
- Modify: `server/src/env.ts`
- Test: `server/tests/jwt.test.ts`
- Modify: `server/package.json` (dependencia `jose`)

**Interfaces:**

- Consumes: nada.
- Produces:
  - `type TokenPayload = { sub: string }`.
  - `interface TokenService { sign(payload: TokenPayload): Promise<string>; verify(token: string): Promise<TokenPayload> }`.
  - `function createTokenService(input: { secret: string; expiresIn: string }): TokenService`.
  - `function durationToSeconds(value: string): number`.
  - `env.jwtSecret: string`, `env.jwtExpiresIn: string`.

- [ ] **Step 1: Instalar `jose`**

Run (en `server/`): `npm install jose`
Expected: `jose` aparece en `dependencies` de `server/package.json`.

- [ ] **Step 2: Escribir el test que falla**

```typescript
// server/tests/jwt.test.ts
import { describe, expect, it, vi } from 'vitest';

import { createTokenService, durationToSeconds } from '../src/lib/jwt.js';

const secret = 'secreto-de-prueba';

describe('durationToSeconds', () => {
  it('convierte horas, minutos y segundos a segundos', () => {
    expect(durationToSeconds('8h')).toBe(28800);
    expect(durationToSeconds('30m')).toBe(1800);
    expect(durationToSeconds('45s')).toBe(45);
  });
});

describe('createTokenService', () => {
  it('firma y verifica un token con el subject', async () => {
    const service = createTokenService({ secret, expiresIn: '8h' });

    const token = await service.sign({ sub: 'usuario-1' });

    expect(token.split('.')).toHaveLength(3);
    await expect(service.verify(token)).resolves.toEqual({ sub: 'usuario-1' });
  });

  it('rechaza un token con firma inválida', async () => {
    const service = createTokenService({ secret, expiresIn: '8h' });
    const otro = createTokenService({ secret: 'otro-secreto', expiresIn: '8h' });

    const token = await otro.sign({ sub: 'usuario-1' });

    await expect(service.verify(token)).rejects.toThrow();
  });

  it('rechaza un token expirado', async () => {
    const service = createTokenService({ secret, expiresIn: '1s' });
    const token = await service.sign({ sub: 'usuario-1' });

    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 10_000);
    await expect(service.verify(token)).rejects.toThrow();
    vi.useRealTimers();
  });
});
```

- [ ] **Step 3: Correr el test y verificar que falla**

Run (en `server/`): `npm test -- jwt`
Expected: FAIL — no existe `../src/lib/jwt.js`.

- [ ] **Step 4: Implementar `lib/jwt.ts`**

```typescript
// server/src/lib/jwt.ts
import { SignJWT, jwtVerify } from 'jose';

export type TokenPayload = { sub: string };

export interface TokenService {
  sign(payload: TokenPayload): Promise<string>;
  verify(token: string): Promise<TokenPayload>;
}

const UNIT_FACTORS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

export function durationToSeconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value.trim());
  if (!match) {
    return Number(value);
  }
  const amount = Number(match[1]);
  const factor = UNIT_FACTORS[match[2]];
  return amount * factor;
}

export function createTokenService(input: {
  secret: string;
  expiresIn: string;
}): TokenService {
  const key = new TextEncoder().encode(input.secret);

  return {
    async sign({ sub }) {
      return new SignJWT({})
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(sub)
        .setIssuedAt()
        .setExpirationTime(input.expiresIn)
        .sign(key);
    },
    async verify(token) {
      const { payload } = await jwtVerify(token, key);
      if (typeof payload.sub !== 'string') {
        throw new Error('Token sin subject.');
      }
      return { sub: payload.sub };
    },
  };
}
```

- [ ] **Step 5: Correr el test y verificar que pasa**

Run (en `server/`): `npm test -- jwt`
Expected: PASS.

- [ ] **Step 6: Extender `env.ts`**

```typescript
// server/src/env.ts
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret && process.env.NODE_ENV === 'production') {
  throw new Error('Falta la variable de entorno JWT_SECRET.');
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgres://curita:curita@localhost:5432/curita',
  jwtSecret: jwtSecret ?? 'curita-dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
};
```

- [ ] **Step 7: Typecheck y commit**

Run (en `server/`): `npm run typecheck`
Expected: PASS.

```bash
git add server/package.json server/package-lock.json server/src/lib/jwt.ts server/src/env.ts server/tests/jwt.test.ts
git commit -m "feat(server): add JWT token service and config"
```

---

### Task 2: Esquema Zod de sign-in

**Files:**

- Modify: `server/src/modules/auth/auth.schemas.ts`
- Test: `server/tests/auth-sign-in-schema.test.ts`

**Interfaces:**

- Consumes: `emailSchema` de `auth.schemas.ts`.
- Produces:
  - `const signInSchema` (objeto Zod con `email` y `password`).
  - `type SignInInput = z.infer<typeof signInSchema>` (`{ email: string; password: string }`).

- [ ] **Step 1: Escribir el test que falla**

```typescript
// server/tests/auth-sign-in-schema.test.ts
import { describe, expect, it } from 'vitest';

import { signInSchema } from '../src/modules/auth/auth.schemas.js';

describe('signInSchema', () => {
  it('normaliza el email a minúsculas y acepta credenciales válidas', () => {
    const result = signInSchema.safeParse({
      email: '  Ana@Example.COM  ',
      password: 'secreto123',
    });

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      email: 'ana@example.com',
      password: 'secreto123',
    });
  });

  it('rechaza un email vacío', () => {
    const result = signInSchema.safeParse({ email: '', password: 'secreto123' });
    expect(result.success).toBe(false);
  });

  it('rechaza una contraseña vacía', () => {
    const result = signInSchema.safeParse({
      email: 'ana@example.com',
      password: '',
    });
    expect(result.success).toBe(false);
  });
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run (en `server/`): `npm test -- auth-sign-in-schema`
Expected: FAIL — `signInSchema` no exportado.

- [ ] **Step 3: Agregar `signInSchema` a `auth.schemas.ts`**

```typescript
// server/src/modules/auth/auth.schemas.ts (al final del archivo)
export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string({ message: 'Ingresá tu contraseña.' })
    .min(1, { message: 'Ingresá tu contraseña.' })
    .max(128, {
      message: 'La contraseña no puede superar los 128 caracteres.',
    }),
});

export type SignInInput = z.infer<typeof signInSchema>;
```

- [ ] **Step 4: Correr el test y verificar que pasa**

Run (en `server/`): `npm test -- auth-sign-in-schema`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/auth/auth.schemas.ts server/tests/auth-sign-in-schema.test.ts
git commit -m "feat(server): add sign-in validation schema"
```

---

### Task 3: Repositorios de lectura

**Files:**

- Modify: `server/src/modules/usuario/usuario.repository.ts`
- Modify: `server/src/modules/usuario/usuarioRol.repository.ts`
- Create: `server/src/modules/usuario/usuarioPermiso.repository.ts`
- Create: `server/src/modules/permiso/permiso.repository.ts`
- Create: `server/src/modules/hospital/hospital.repository.ts`
- Test: `server/tests/auth-repositories.test.ts`

**Interfaces:**

- Consumes: `Executor` de `../../db.js`; tablas `usuario`, `persona`, `usuario_rol`, `rol`, `usuario_permiso`, `permiso`, `permiso_rol`, `hospital`.
- Produces:
  - `type UsuarioConCredenciales = { id: string; personaId: string; nombre: string; apellido: string; email: string | null; passwordHash: string; fechaBaja: Date | null }`.
  - `type UsuarioActivo = { id: string; personaId: string; nombre: string; apellido: string; email: string | null }`.
  - `UsuarioRepository.buscarPorEmailConCredenciales(email: string): Promise<UsuarioConCredenciales | undefined>`.
  - `UsuarioRepository.buscarActivoPorId(id: string): Promise<UsuarioActivo | undefined>`.
  - `type AsignacionActiva = { idRol: string; rolNombre: string; idHospital: string | null }`.
  - `UsuarioRolRepository.listarAsignacionesActivas(idUsuario: string): Promise<AsignacionActiva[]>`.
  - `UsuarioPermisoRepository.listarPermisosDirectosActivos(idUsuario: string): Promise<string[]>`.
  - `PermisoRepository.listarNombresPorRoles(idsRol: string[]): Promise<string[]>`.
  - `type HospitalBasico = { id: string; nombre: string }`.
  - `HospitalRepository.listarPorIds(ids: string[]): Promise<HospitalBasico[]>`.

- [ ] **Step 1: Escribir el test que falla**

```typescript
// server/tests/auth-repositories.test.ts
import { describe, expect, it, vi } from 'vitest';

import type { Executor } from '../src/db.js';
import { createHospitalRepository } from '../src/modules/hospital/hospital.repository.js';
import { createPermisoRepository } from '../src/modules/permiso/permiso.repository.js';
import { createUsuarioPermisoRepository } from '../src/modules/usuario/usuarioPermiso.repository.js';
import { createUsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';
import { createUsuarioRepository } from '../src/modules/usuario/usuario.repository.js';

function buildFakeExecutor() {
  const rows: unknown[] = [];
  const limit = vi.fn(async () => rows);
  const where = vi.fn(() => Object.assign(Promise.resolve(rows), { limit }));
  const innerJoin = vi.fn(() => ({ where }));
  const from = vi.fn(() => ({ innerJoin, where }));
  const select = vi.fn(() => ({ from }));
  const executor = { select } as unknown as Executor;
  return {
    executor,
    select,
    innerJoin,
    where,
    limit,
    setRows: (next: unknown[]) => rows.splice(0, rows.length, ...next),
  };
}

describe('usuario repository', () => {
  it('buscarPorEmailConCredenciales devuelve la fila con el hash', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([
      {
        id: 'usuario-1',
        personaId: 'persona-1',
        nombre: 'Ana',
        apellido: 'Pérez',
        email: 'ana@example.com',
        passwordHash: 'hash',
        fechaBaja: null,
      },
    ]);

    const repo = createUsuarioRepository(fake.executor);
    const row = await repo.buscarPorEmailConCredenciales('Ana@Example.com');

    expect(row?.passwordHash).toBe('hash');
    expect(fake.innerJoin).toHaveBeenCalledOnce();
    expect(fake.limit).toHaveBeenCalledWith(1);
  });

  it('buscarActivoPorId devuelve undefined si no hay fila', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([]);
    const repo = createUsuarioRepository(fake.executor);

    await expect(repo.buscarActivoPorId('usuario-1')).resolves.toBeUndefined();
  });
});

describe('usuarioRol repository', () => {
  it('listarAsignacionesActivas devuelve rol y hospital', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([
      { idRol: 'rol-1', rolNombre: 'PACIENTE', idHospital: null },
      { idRol: 'rol-2', rolNombre: 'MEDICO', idHospital: 'hospital-1' },
    ]);
    const repo = createUsuarioRolRepository(fake.executor);

    await expect(repo.listarAsignacionesActivas('usuario-1')).resolves.toEqual([
      { idRol: 'rol-1', rolNombre: 'PACIENTE', idHospital: null },
      { idRol: 'rol-2', rolNombre: 'MEDICO', idHospital: 'hospital-1' },
    ]);
  });
});

describe('permiso repositories', () => {
  it('usuarioPermiso lista nombres directos', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([{ nombre: 'ver_pacientes' }]);
    const repo = createUsuarioPermisoRepository(fake.executor);

    await expect(
      repo.listarPermisosDirectosActivos('usuario-1'),
    ).resolves.toEqual(['ver_pacientes']);
  });

  it('permiso lista nombres por roles y corta si no hay roles', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([{ nombre: 'editar_turnos' }]);
    const repo = createPermisoRepository(fake.executor);

    await expect(repo.listarNombresPorRoles(['rol-1'])).resolves.toEqual([
      'editar_turnos',
    ]);
    await expect(repo.listarNombresPorRoles([])).resolves.toEqual([]);
    expect(fake.select).toHaveBeenCalledOnce();
  });
});

describe('hospital repository', () => {
  it('listarPorIds devuelve hospitales y corta si no hay ids', async () => {
    const fake = buildFakeExecutor();
    fake.setRows([{ id: 'hospital-1', nombre: 'Hospital Neuquén' }]);
    const repo = createHospitalRepository(fake.executor);

    await expect(repo.listarPorIds(['hospital-1'])).resolves.toEqual([
      { id: 'hospital-1', nombre: 'Hospital Neuquén' },
    ]);
    await expect(repo.listarPorIds([])).resolves.toEqual([]);
    expect(fake.select).toHaveBeenCalledOnce();
  });
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run (en `server/`): `npm test -- auth-repositories`
Expected: FAIL — los repositorios nuevos no existen.

- [ ] **Step 3: Extender `usuario.repository.ts`**

```typescript
// server/src/modules/usuario/usuario.repository.ts
import { and, eq, isNull, sql } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { persona, usuario } from '../../db/schema/index.js';

export type CreateUsuarioInput = {
  personaId: string;
  passwordHash: string;
};

export type UsuarioCreado = {
  id: string;
  personaId: string;
};

export type UsuarioConCredenciales = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
  passwordHash: string;
  fechaBaja: Date | null;
};

export type UsuarioActivo = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  email: string | null;
};

export interface UsuarioRepository {
  crear(input: CreateUsuarioInput): Promise<UsuarioCreado>;
  buscarPorEmailConCredenciales(
    email: string,
  ): Promise<UsuarioConCredenciales | undefined>;
  buscarActivoPorId(id: string): Promise<UsuarioActivo | undefined>;
}

export function createUsuarioRepository(executor: Executor): UsuarioRepository {
  return {
    async crear({ personaId, passwordHash }) {
      const [row] = await executor
        .insert(usuario)
        .values({ idPersona: personaId, passwordHash })
        .returning({ id: usuario.id, personaId: usuario.idPersona });
      return row;
    },

    async buscarPorEmailConCredenciales(email) {
      const [row] = await executor
        .select({
          id: usuario.id,
          personaId: usuario.idPersona,
          passwordHash: usuario.passwordHash,
          fechaBaja: usuario.fechaBaja,
          nombre: persona.nombre,
          apellido: persona.apellido,
          email: persona.email,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(sql`lower(${persona.email}) = ${email.toLowerCase()}`)
        .limit(1);
      return row;
    },

    async buscarActivoPorId(id) {
      const [row] = await executor
        .select({
          id: usuario.id,
          personaId: usuario.idPersona,
          nombre: persona.nombre,
          apellido: persona.apellido,
          email: persona.email,
        })
        .from(usuario)
        .innerJoin(persona, eq(usuario.idPersona, persona.id))
        .where(and(eq(usuario.id, id), isNull(usuario.fechaBaja)))
        .limit(1);
      return row;
    },
  };
}
```

- [ ] **Step 4: Extender `usuarioRol.repository.ts`**

```typescript
// server/src/modules/usuario/usuarioRol.repository.ts
import { and, eq, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { rol, usuarioRol } from '../../db/schema/index.js';

export type CreateUsuarioRolInput = {
  idUsuario: string;
  idRol: string;
  idHospital: string | null;
};

export type AsignacionActiva = {
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
};

export interface UsuarioRolRepository {
  asignar(input: CreateUsuarioRolInput): Promise<void>;
  listarAsignacionesActivas(idUsuario: string): Promise<AsignacionActiva[]>;
}

export function createUsuarioRolRepository(
  executor: Executor,
): UsuarioRolRepository {
  return {
    async asignar(input) {
      await executor.insert(usuarioRol).values(input);
    },

    async listarAsignacionesActivas(idUsuario) {
      return executor
        .select({
          idRol: usuarioRol.idRol,
          rolNombre: rol.nombre,
          idHospital: usuarioRol.idHospital,
        })
        .from(usuarioRol)
        .innerJoin(rol, eq(usuarioRol.idRol, rol.id))
        .where(
          and(
            eq(usuarioRol.idUsuario, idUsuario),
            isNull(usuarioRol.fechaBaja),
          ),
        );
    },
  };
}
```

- [ ] **Step 5: Crear `usuarioPermiso.repository.ts`**

```typescript
// server/src/modules/usuario/usuarioPermiso.repository.ts
import { and, eq, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { permiso, usuarioPermiso } from '../../db/schema/index.js';

export interface UsuarioPermisoRepository {
  listarPermisosDirectosActivos(idUsuario: string): Promise<string[]>;
}

export function createUsuarioPermisoRepository(
  executor: Executor,
): UsuarioPermisoRepository {
  return {
    async listarPermisosDirectosActivos(idUsuario) {
      const rows = await executor
        .select({ nombre: permiso.nombre })
        .from(usuarioPermiso)
        .innerJoin(permiso, eq(usuarioPermiso.idPermiso, permiso.id))
        .where(
          and(
            eq(usuarioPermiso.idUsuario, idUsuario),
            isNull(usuarioPermiso.fechaBaja),
            isNull(permiso.fechaBaja),
          ),
        );
      return rows.map((row) => row.nombre);
    },
  };
}
```

- [ ] **Step 6: Crear `permiso.repository.ts`**

```typescript
// server/src/modules/permiso/permiso.repository.ts
import { and, eq, inArray, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { permiso, permisoRol } from '../../db/schema/index.js';

export interface PermisoRepository {
  listarNombresPorRoles(idsRol: string[]): Promise<string[]>;
}

export function createPermisoRepository(executor: Executor): PermisoRepository {
  return {
    async listarNombresPorRoles(idsRol) {
      if (idsRol.length === 0) {
        return [];
      }
      const rows = await executor
        .select({ nombre: permiso.nombre })
        .from(permisoRol)
        .innerJoin(permiso, eq(permisoRol.idPermiso, permiso.id))
        .where(
          and(
            inArray(permisoRol.idRol, idsRol),
            isNull(permisoRol.fechaBaja),
            isNull(permiso.fechaBaja),
          ),
        );
      return rows.map((row) => row.nombre);
    },
  };
}
```

- [ ] **Step 7: Crear `hospital.repository.ts`**

```typescript
// server/src/modules/hospital/hospital.repository.ts
import { inArray } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { hospital } from '../../db/schema/index.js';

export type HospitalBasico = {
  id: string;
  nombre: string;
};

export interface HospitalRepository {
  listarPorIds(ids: string[]): Promise<HospitalBasico[]>;
}

export function createHospitalRepository(
  executor: Executor,
): HospitalRepository {
  return {
    async listarPorIds(ids) {
      if (ids.length === 0) {
        return [];
      }
      return executor
        .select({ id: hospital.id, nombre: hospital.nombre })
        .from(hospital)
        .where(inArray(hospital.id, ids));
    },
  };
}
```

- [ ] **Step 8: Correr el test y verificar que pasa**

Run (en `server/`): `npm test -- auth-repositories`
Expected: PASS.

- [ ] **Step 9: Typecheck y commit**

Run (en `server/`): `npm run typecheck`
Expected: PASS.

```bash
git add server/src/modules/usuario server/src/modules/permiso server/src/modules/hospital server/tests/auth-repositories.test.ts
git commit -m "feat(server): add read repositories for session resolution"
```

---

### Task 4: `authService.signIn` (TDD)

**Files:**

- Modify: `server/src/modules/auth/auth.service.ts`
- Modify: `server/tests/auth-service.test.ts`

**Interfaces:**

- Consumes: `TokenService`, `PasswordHasher`, `UsuarioRepository`, `AppError`, `SignInInput`.
- Produces:
  - `AuthDependencies` gana `usuarioRepository`, `usuarioRolRepository`, `usuarioPermisoRepository`, `permisoRepository`, `hospitalRepository`, `tokenService`, `expiresInSeconds`.
  - `type SignInResult = { accessToken: string; tokenType: 'Bearer'; expiresIn: number }`.
  - `AuthService.signIn(input: SignInInput): Promise<SignInResult>`.

- [ ] **Step 1: Extender `buildDeps` y agregar el test que falla**

Reemplazar en `server/tests/auth-service.test.ts` los imports y `buildDeps` por:

```typescript
// server/tests/auth-service.test.ts (imports)
import { describe, expect, it, vi } from 'vitest';

import { createAuthService } from '../src/modules/auth/auth.service.js';
import type { AuthDependencies, RepositoryContext } from '../src/modules/auth/auth.service.js';
import type { HospitalRepository } from '../src/modules/hospital/hospital.repository.js';
import type { PacienteRepository } from '../src/modules/paciente/paciente.repository.js';
import type { PermisoRepository } from '../src/modules/permiso/permiso.repository.js';
import type { PersonaCreada, PersonaRepository } from '../src/modules/persona/persona.repository.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioPermisoRepository } from '../src/modules/usuario/usuarioPermiso.repository.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';
import type { PasswordHasher } from '../src/lib/password.js';
import type { TokenService } from '../src/lib/jwt.js';
```

```typescript
// server/tests/auth-service.test.ts (reemplaza buildDeps)
function buildDeps(overrides?: {
  persona?: Partial<PersonaRepository>;
  usuario?: Partial<UsuarioRepository>;
  rol?: Partial<RolRepository>;
  usuarioRol?: Partial<UsuarioRolRepository>;
  paciente?: Partial<PacienteRepository>;
  usuarioPermiso?: Partial<UsuarioPermisoRepository>;
  permiso?: Partial<PermisoRepository>;
  hospital?: Partial<HospitalRepository>;
  tokenService?: Partial<TokenService>;
  hasher?: Partial<PasswordHasher>;
}) {
  const personaCreada: PersonaCreada = {
    id: 'persona-1',
    nombre: 'Ana',
    apellido: 'Pérez',
    numeroDocumento: 30123456,
    fechaNacimiento: '1990-05-14',
    sexo: 'Femenino',
    telefono: '+54 11 5555 1234',
    email: 'ana@example.com',
    domicilio: 'Av. Siempre Viva 742',
  };
  const persona: PersonaRepository = {
    buscarPorNumeroDocumento: vi.fn().mockResolvedValue(undefined),
    buscarPorEmail: vi.fn().mockResolvedValue(undefined),
    crear: vi.fn().mockResolvedValue(personaCreada),
    ...overrides?.persona,
  };
  const usuario: UsuarioRepository = {
    crear: vi.fn().mockResolvedValue({ id: 'usuario-1', personaId: 'persona-1' }),
    buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(undefined),
    buscarActivoPorId: vi.fn().mockResolvedValue(undefined),
    ...overrides?.usuario,
  };
  const rol: RolRepository = {
    buscarPorNombre: vi.fn().mockResolvedValue({ id: 'rol-paciente' }),
    ...overrides?.rol,
  };
  const usuarioRol: UsuarioRolRepository = {
    asignar: vi.fn().mockResolvedValue(undefined),
    listarAsignacionesActivas: vi.fn().mockResolvedValue([]),
    ...overrides?.usuarioRol,
  };
  const paciente: PacienteRepository = {
    crear: vi.fn().mockResolvedValue({ personaId: 'persona-1' }),
    ...overrides?.paciente,
  };
  const usuarioPermiso: UsuarioPermisoRepository = {
    listarPermisosDirectosActivos: vi.fn().mockResolvedValue([]),
    ...overrides?.usuarioPermiso,
  };
  const permiso: PermisoRepository = {
    listarNombresPorRoles: vi.fn().mockResolvedValue([]),
    ...overrides?.permiso,
  };
  const hospital: HospitalRepository = {
    listarPorIds: vi.fn().mockResolvedValue([]),
    ...overrides?.hospital,
  };
  const tokenService: TokenService = {
    sign: vi.fn().mockResolvedValue('jwt-firmado'),
    verify: vi.fn().mockResolvedValue({ sub: 'usuario-1' }),
    ...overrides?.tokenService,
  };
  const repos: RepositoryContext = {
    persona,
    usuario,
    rol,
    usuarioRol,
    paciente,
  };
  const transaction = <T>(
    fn: (repos: RepositoryContext) => Promise<T>,
  ): Promise<T> => fn(repos);
  const hasher = {
    hash: vi.fn().mockResolvedValue('hash-seguro'),
    verify: vi.fn().mockResolvedValue(true),
    ...overrides?.hasher,
  };
  const deps: AuthDependencies = {
    transaction,
    hasher,
    personaRepository: persona,
    usuarioRepository: usuario,
    usuarioRolRepository: usuarioRol,
    usuarioPermisoRepository: usuarioPermiso,
    permisoRepository: permiso,
    hospitalRepository: hospital,
    tokenService,
    expiresInSeconds: 28800,
  };
  const service = createAuthService(deps);
  return {
    service,
    persona,
    usuario,
    rol,
    usuarioRol,
    paciente,
    usuarioPermiso,
    permiso,
    hospital,
    tokenService,
    hasher,
  };
}
```

Agregar el describe nuevo:

```typescript
// server/tests/auth-service.test.ts (nuevo describe)
const credenciales = { email: 'ana@example.com', password: 'secreto123' };

const usuarioActivo = {
  id: 'usuario-1',
  personaId: 'persona-1',
  nombre: 'Ana',
  apellido: 'Pérez',
  email: 'ana@example.com',
  passwordHash: 'hash-seguro',
  fechaBaja: null,
};

describe('authService.signIn', () => {
  it('devuelve un token cuando las credenciales son válidas', async () => {
    const { service, tokenService, hasher } = buildDeps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(usuarioActivo),
      },
    });

    await expect(service.signIn(credenciales)).resolves.toEqual({
      accessToken: 'jwt-firmado',
      tokenType: 'Bearer',
      expiresIn: 28800,
    });
    expect(hasher.verify).toHaveBeenCalledWith('secreto123', 'hash-seguro');
    expect(tokenService.sign).toHaveBeenCalledWith({ sub: 'usuario-1' });
  });

  it('rechaza con 401 genérico si la contraseña es incorrecta', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(usuarioActivo),
      },
      hasher: { hash: vi.fn(), verify: vi.fn().mockResolvedValue(false) },
    });

    await expect(service.signIn(credenciales)).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  });

  it('ejecuta verify con un hash dummy si el email no existe (Review Focus)', async () => {
    const { service, hasher } = buildDeps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue(undefined),
      },
      hasher: { hash: vi.fn(), verify: vi.fn().mockResolvedValue(false) },
    });

    await expect(service.signIn(credenciales)).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
    expect(hasher.verify).toHaveBeenCalledOnce();
    const [, hashArg] = (hasher.verify as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(hashArg).toContain('$argon2');
  });

  it('rechaza con el mismo 401 una cuenta inactiva (Review Focus)', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarPorEmailConCredenciales: vi.fn().mockResolvedValue({
          ...usuarioActivo,
          fechaBaja: new Date(),
        }),
      },
    });

    await expect(service.signIn(credenciales)).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'El correo o la contraseña no son correctos.',
    });
  });
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run (en `server/`): `npm test -- auth-service`
Expected: FAIL — `signIn` no existe y `AuthDependencies` no acepta los campos nuevos.

- [ ] **Step 3: Extender `auth.service.ts`**

Aplicar estos cambios en `server/src/modules/auth/auth.service.ts`:

```typescript
// imports agregados
import type { TokenService } from '../../lib/jwt.js';
import type { HospitalRepository } from '../hospital/hospital.repository.js';
import type { PermisoRepository } from '../permiso/permiso.repository.js';
import type { UsuarioPermisoRepository } from '../usuario/usuarioPermiso.repository.js';
import type { SignInInput } from './auth.schemas.js';

// tipo de dependencias
export type AuthDependencies = {
  transaction: TransactionRunner;
  hasher: PasswordHasher;
  personaRepository: PersonaRepository;
  usuarioRepository: UsuarioRepository;
  usuarioRolRepository: UsuarioRolRepository;
  usuarioPermisoRepository: UsuarioPermisoRepository;
  permisoRepository: PermisoRepository;
  hospitalRepository: HospitalRepository;
  tokenService: TokenService;
  expiresInSeconds: number;
};

export type SignInResult = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
};

const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=65536,p=4,t=3$txmQCMBa8aCI66u0+bM/+A$TgJh3dURTiTpmV/Memmg17m1DVWKdfXEmHTKIw31JWs';

export interface AuthService {
  signUp(input: SignUpInput): Promise<SignUpResult>;
  checkDocumento(numeroDocumento: number): Promise<{ disponible: boolean }>;
  checkEmail(email: string): Promise<{ disponible: boolean }>;
  signIn(input: SignInInput): Promise<SignInResult>;
}
```

```typescript
// dentro de createAuthService: destructurar las nuevas deps y agregar signIn
export function createAuthService({
  transaction,
  hasher,
  personaRepository,
  usuarioRepository,
  usuarioRolRepository,
  usuarioPermisoRepository,
  permisoRepository,
  hospitalRepository,
  tokenService,
  expiresInSeconds,
}: AuthDependencies): AuthService {
  return {
    // ...signUp, checkDocumento y checkEmail sin cambios...

    async signIn(input) {
      const usuarioEncontrado =
        await usuarioRepository.buscarPorEmailConCredenciales(input.email);

      // Siempre se verifica un hash (real o dummy) para no filtrar por timing.
      const passwordHash =
        usuarioEncontrado?.passwordHash ?? DUMMY_PASSWORD_HASH;
      const passwordValida = await hasher.verify(input.password, passwordHash);

      const puedeIngresar =
        usuarioEncontrado !== undefined &&
        usuarioEncontrado.fechaBaja === null &&
        passwordValida;

      if (!puedeIngresar) {
        throw new AppError(
          401,
          'INVALID_CREDENTIALS',
          'El correo o la contraseña no son correctos.',
        );
      }

      const accessToken = await tokenService.sign({
        sub: usuarioEncontrado.id,
      });

      return { accessToken, tokenType: 'Bearer', expiresIn: expiresInSeconds };
    },
  };
}
```

- [ ] **Step 4: Correr el test y verificar que pasa**

Run (en `server/`): `npm test -- auth-service`
Expected: PASS (incluye `signUp`, `checkDocumento`, `checkEmail` y `signIn`).

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/auth/auth.service.ts server/tests/auth-service.test.ts
git commit -m "feat(server): implement sign-in with JWT and generic errors"
```

---

### Task 5: `authService.getSession` (TDD)

**Files:**

- Modify: `server/src/modules/auth/auth.service.ts`
- Modify: `server/tests/auth-service.test.ts`

**Interfaces:**

- Consumes: `UsuarioRepository.buscarActivoPorId`, `UsuarioRolRepository.listarAsignacionesActivas`, `PermisoRepository.listarNombresPorRoles`, `UsuarioPermisoRepository.listarPermisosDirectosActivos`, `HospitalRepository.listarPorIds`.
- Produces:
  - `type SessionRol = { id: string; nombre: string; idHospital: string | null }`.
  - `type SessionHospital = { id: string; nombre: string; roles: string[] }`.
  - `type Session = { usuario: { id: string; personaId: string }; persona: { id: string; nombre: string; apellido: string; email: string | null }; roles: SessionRol[]; permisos: string[]; hospitales: SessionHospital[] }`.
  - `AuthService.getSession(usuarioId: string): Promise<Session>`.

- [ ] **Step 1: Agregar los tests que fallan**

```typescript
// server/tests/auth-service.test.ts (nuevo describe)
describe('authService.getSession', () => {
  it('compone persona, roles, permisos únicos y hospitales', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue({
          id: 'usuario-1',
          personaId: 'persona-1',
          nombre: 'Ana',
          apellido: 'Pérez',
          email: 'ana@example.com',
        }),
      },
      usuarioRol: {
        asignar: vi.fn(),
        listarAsignacionesActivas: vi.fn().mockResolvedValue([
          { idRol: 'rol-paciente', rolNombre: 'PACIENTE', idHospital: null },
          { idRol: 'rol-medico', rolNombre: 'MEDICO', idHospital: 'hospital-1' },
        ]),
      },
      permiso: {
        listarNombresPorRoles: vi
          .fn()
          .mockResolvedValue(['ver_turnos', 'ver_turnos']),
      },
      usuarioPermiso: {
        listarPermisosDirectosActivos: vi
          .fn()
          .mockResolvedValue(['ver_turnos', 'editar_perfil']),
      },
      hospital: {
        listarPorIds: vi
          .fn()
          .mockResolvedValue([{ id: 'hospital-1', nombre: 'Hospital Neuquén' }]),
      },
    });

    await expect(service.getSession('usuario-1')).resolves.toEqual({
      usuario: { id: 'usuario-1', personaId: 'persona-1' },
      persona: {
        id: 'persona-1',
        nombre: 'Ana',
        apellido: 'Pérez',
        email: 'ana@example.com',
      },
      roles: [
        { id: 'rol-paciente', nombre: 'PACIENTE', idHospital: null },
        { id: 'rol-medico', nombre: 'MEDICO', idHospital: 'hospital-1' },
      ],
      permisos: ['ver_turnos', 'editar_perfil'],
      hospitales: [
        { id: 'hospital-1', nombre: 'Hospital Neuquén', roles: ['MEDICO'] },
      ],
    });
  });

  it('falla con 401 UNAUTHENTICATED si el usuario no está activo', async () => {
    const { service } = buildDeps({
      usuario: { buscarActivoPorId: vi.fn().mockResolvedValue(undefined) },
    });

    await expect(service.getSession('usuario-1')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    });
  });

  it('no expone el hash en la sesión (Review Focus)', async () => {
    const { service } = buildDeps({
      usuario: {
        buscarActivoPorId: vi.fn().mockResolvedValue({
          id: 'usuario-1',
          personaId: 'persona-1',
          nombre: 'Ana',
          apellido: 'Pérez',
          email: 'ana@example.com',
        }),
      },
    });

    const session = await service.getSession('usuario-1');

    expect(JSON.stringify(session)).not.toContain('password');
    expect(JSON.stringify(session)).not.toContain('hash');
  });
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run (en `server/`): `npm test -- auth-service`
Expected: FAIL — `getSession` no existe.

- [ ] **Step 3: Implementar `getSession`**

```typescript
// server/src/modules/auth/auth.service.ts (tipos)
export type SessionRol = {
  id: string;
  nombre: string;
  idHospital: string | null;
};

export type SessionHospital = {
  id: string;
  nombre: string;
  roles: string[];
};

export type Session = {
  usuario: { id: string; personaId: string };
  persona: {
    id: string;
    nombre: string;
    apellido: string;
    email: string | null;
  };
  roles: SessionRol[];
  permisos: string[];
  hospitales: SessionHospital[];
};
```

```typescript
// dentro del objeto devuelto por createAuthService
async getSession(usuarioId) {
  const usuarioActivo = await usuarioRepository.buscarActivoPorId(usuarioId);
  if (!usuarioActivo) {
    throw new AppError(
      401,
      'UNAUTHENTICATED',
      'Se requiere iniciar sesión.',
    );
  }

  const asignaciones =
    await usuarioRolRepository.listarAsignacionesActivas(usuarioId);

  const roles: SessionRol[] = asignaciones.map((asignacion) => ({
    id: asignacion.idRol,
    nombre: asignacion.rolNombre,
    idHospital: asignacion.idHospital,
  }));

  const idsRol = [...new Set(asignaciones.map((a) => a.idRol))];
  const [permisosDeRoles, permisosDirectos] = await Promise.all([
    permisoRepository.listarNombresPorRoles(idsRol),
    usuarioPermisoRepository.listarPermisosDirectosActivos(usuarioId),
  ]);
  const permisos = [
    ...new Set([...permisosDeRoles, ...permisosDirectos]),
  ];

  const idsHospital = [
    ...new Set(
      asignaciones
        .map((a) => a.idHospital)
        .filter((id): id is string => id !== null),
    ),
  ];
  const hospitalesBase = await hospitalRepository.listarPorIds(idsHospital);
  const hospitales: SessionHospital[] = hospitalesBase.map((hospital) => ({
    id: hospital.id,
    nombre: hospital.nombre,
    roles: asignaciones
      .filter((a) => a.idHospital === hospital.id)
      .map((a) => a.rolNombre),
  }));

  return {
    usuario: { id: usuarioActivo.id, personaId: usuarioActivo.personaId },
    persona: {
      id: usuarioActivo.personaId,
      nombre: usuarioActivo.nombre,
      apellido: usuarioActivo.apellido,
      email: usuarioActivo.email,
    },
    roles,
    permisos,
    hospitales,
  };
},
```

- [ ] **Step 4: Correr el test y verificar que pasa**

Run (en `server/`): `npm test -- auth-service`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/auth/auth.service.ts server/tests/auth-service.test.ts
git commit -m "feat(server): resolve authenticated session context"
```

---

### Task 6: Middlewares `requireAuth`, `requireRole`, `requireHospitalAccess`

**Files:**

- Create: `server/src/middleware/authenticate.ts`
- Create: `server/src/middleware/authorize.ts`
- Test: `server/tests/middleware-auth.test.ts`

**Interfaces:**

- Consumes: `TokenService`, `UsuarioRepository.buscarActivoPorId`, `UsuarioRolRepository.listarAsignacionesActivas`, `AppError`.
- Produces:
  - `function createAuthenticate(deps: { tokenService: TokenService; usuarioRepository: Pick<UsuarioRepository, 'buscarActivoPorId'> }): RequestHandler` — deja `res.locals.auth = { usuarioId }`.
  - `function createRequireRole(repo: Pick<UsuarioRolRepository, 'listarAsignacionesActivas'>): (roles: string[]) => RequestHandler`.
  - `function createRequireHospitalAccess(repo: Pick<UsuarioRolRepository, 'listarAsignacionesActivas'>): (paramName?: string) => RequestHandler` — deja `res.locals.hospitalId`.

- [ ] **Step 1: Escribir el test que falla**

```typescript
// server/tests/middleware-auth.test.ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createAuthenticate } from '../src/middleware/authenticate.js';
import {
  createRequireHospitalAccess,
  createRequireRole,
} from '../src/middleware/authorize.js';
import { errorHandler } from '../src/middleware/error-handler.js';
import type { TokenService } from '../src/lib/jwt.js';

function buildAuthenticate(overrides: {
  verify?: ReturnType<typeof vi.fn>;
  buscarActivoPorId?: ReturnType<typeof vi.fn>;
} = {}) {
  const tokenService = {
    sign: vi.fn(),
    verify: overrides.verify ?? vi.fn().mockResolvedValue({ sub: 'usuario-1' }),
  } as unknown as TokenService;
  const usuarioRepository = {
    buscarActivoPorId:
      overrides.buscarActivoPorId ??
      vi.fn().mockResolvedValue({ id: 'usuario-1', personaId: 'persona-1' }),
  };
  return createAuthenticate({ tokenService, usuarioRepository });
}

describe('requireAuth', () => {
  it('responde 401 UNAUTHENTICATED sin header', async () => {
    const app = express();
    app.get('/privado', buildAuthenticate(), (_req, res) => res.json({ ok: true }));
    app.use(errorHandler);

    const response = await request(app).get('/privado');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('responde 401 UNAUTHENTICATED con token inválido (Review Focus)', async () => {
    const app = express();
    app.get(
      '/privado',
      buildAuthenticate({ verify: vi.fn().mockRejectedValue(new Error('inválido')) }),
      (_req, res) => res.json({ ok: true }),
    );
    app.use(errorHandler);

    const response = await request(app)
      .get('/privado')
      .set('Authorization', 'Bearer roto');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('pasa y expone usuarioId con un token válido de usuario activo', async () => {
    const app = express();
    app.get('/privado', buildAuthenticate(), (_req, res) =>
      res.json(res.locals.auth),
    );
    app.use(errorHandler);

    const response = await request(app)
      .get('/privado')
      .set('Authorization', 'Bearer valido');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ usuarioId: 'usuario-1' });
  });

  it('responde 401 si el usuario está inactivo o no existe', async () => {
    const app = express();
    app.get(
      '/privado',
      buildAuthenticate({ buscarActivoPorId: vi.fn().mockResolvedValue(undefined) }),
      (_req, res) => res.json({ ok: true }),
    );
    app.use(errorHandler);

    const response = await request(app)
      .get('/privado')
      .set('Authorization', 'Bearer valido');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });
});

function buildAuthApp(handler: express.RequestHandler) {
  const app = express();
  app.get(
    '/x/:hospitalId?',
    (_req, res, next) => {
      res.locals.auth = { usuarioId: 'usuario-1' };
      next();
    },
    handler,
    (_req, res) => res.json({ ok: true }),
  );
  app.use(errorHandler);
  return app;
}

describe('requireRole', () => {
  it('deja pasar si el usuario tiene uno de los roles', async () => {
    const repo = {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([{ idRol: 'r', rolNombre: 'MEDICO', idHospital: 'h' }]),
    };
    const app = buildAuthApp(createRequireRole(repo)(['MEDICO']));

    const response = await request(app).get('/x');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });

  it('responde 403 FORBIDDEN si no tiene el rol', async () => {
    const repo = {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([{ idRol: 'r', rolNombre: 'PACIENTE', idHospital: null }]),
    };
    const app = buildAuthApp(createRequireRole(repo)(['SUPER_ADMIN']));

    const response = await request(app).get('/x');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });
});

describe('requireHospitalAccess', () => {
  it('responde 403 si el hospital no está en las asignaciones (Review Focus)', async () => {
    const repo = {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([{ idRol: 'r', rolNombre: 'MEDICO', idHospital: 'hospital-1' }]),
    };
    const app = buildAuthApp(createRequireHospitalAccess(repo)());

    const response = await request(app).get('/x/hospital-9');

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('deja pasar y expone hospitalId si tiene acceso', async () => {
    const repo = {
      listarAsignacionesActivas: vi
        .fn()
        .mockResolvedValue([{ idRol: 'r', rolNombre: 'MEDICO', idHospital: 'hospital-1' }]),
    };
    const handler = createRequireHospitalAccess(repo)();
    const app = express();
    app.get('/x/:hospitalId', (req, res, next) => {
      res.locals.auth = { usuarioId: 'usuario-1' };
      next();
    }, handler, (_req, res) => res.json(res.locals.hospitalId));
    app.use(errorHandler);

    const response = await request(app).get('/x/hospital-1');

    expect(response.status).toBe(200);
    expect(response.body).toBe('hospital-1');
  });
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run (en `server/`): `npm test -- middleware-auth`
Expected: FAIL — los módulos nuevos no existen.

- [ ] **Step 3: Implementar `authenticate.ts`**

```typescript
// server/src/middleware/authenticate.ts
import type { RequestHandler } from 'express';

import { AppError } from '../lib/http-error.js';
import type { TokenService } from '../lib/jwt.js';
import type { UsuarioRepository } from '../modules/usuario/usuario.repository.js';

export type AuthenticateDependencies = {
  tokenService: TokenService;
  usuarioRepository: Pick<UsuarioRepository, 'buscarActivoPorId'>;
};

function unauthorized(): AppError {
  return new AppError(401, 'UNAUTHENTICATED', 'Se requiere iniciar sesión.');
}

export function createAuthenticate({
  tokenService,
  usuarioRepository,
}: AuthenticateDependencies): RequestHandler {
  return async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      next(unauthorized());
      return;
    }

    let sub: string;
    try {
      ({ sub } = await tokenService.verify(header.slice('Bearer '.length).trim()));
    } catch {
      next(unauthorized());
      return;
    }

    const usuarioActivo = await usuarioRepository.buscarActivoPorId(sub);
    if (!usuarioActivo) {
      next(unauthorized());
      return;
    }

    res.locals.auth = { usuarioId: usuarioActivo.id };
    next();
  };
}
```

- [ ] **Step 4: Implementar `authorize.ts`**

```typescript
// server/src/middleware/authorize.ts
import type { RequestHandler } from 'express';

import { AppError } from '../lib/http-error.js';
import type { UsuarioRolRepository } from '../modules/usuario/usuarioRol.repository.js';

type AuthRepository = Pick<
  UsuarioRolRepository,
  'listarAsignacionesActivas'
>;

function forbidden(): AppError {
  return new AppError(
    403,
    'FORBIDDEN',
    'No tenés autorización para realizar esta operación.',
  );
}

function authUsuarioId(res: Parameters<RequestHandler>[1]): string | undefined {
  const auth = res.locals.auth as { usuarioId: string } | undefined;
  return auth?.usuarioId;
}

export function createRequireRole(usuarioRolRepository: AuthRepository) {
  return (rolesPermitidos: string[]): RequestHandler => {
    return async (_req, res, next) => {
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }
      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
      const tieneRol = asignaciones.some((asignacion) =>
        rolesPermitidos.includes(asignacion.rolNombre),
      );
      if (!tieneRol) {
        next(forbidden());
        return;
      }
      next();
    };
  };
}

export function createRequireHospitalAccess(
  usuarioRolRepository: AuthRepository,
) {
  return (paramName = 'hospitalId'): RequestHandler => {
    return async (req, res, next) => {
      const usuarioId = authUsuarioId(res);
      const hospitalId = req.params[paramName];
      if (!usuarioId || !hospitalId) {
        next(forbidden());
        return;
      }
      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
      const tieneAcceso = asignaciones.some(
        (asignacion) => asignacion.idHospital === hospitalId,
      );
      if (!tieneAcceso) {
        next(forbidden());
        return;
      }
      res.locals.hospitalId = hospitalId;
      next();
    };
  };
}
```

- [ ] **Step 5: Correr el test y verificar que pasa**

Run (en `server/`): `npm test -- middleware-auth`
Expected: PASS.

- [ ] **Step 6: Typecheck y commit**

Run (en `server/`): `npm run typecheck`
Expected: PASS.

```bash
git add server/src/middleware/authenticate.ts server/src/middleware/authorize.ts server/tests/middleware-auth.test.ts
git commit -m "feat(server): add auth and authorization middlewares"
```

---

### Task 7: Rutas `POST /auth/sign-in` y `GET /auth/me` + wiring

**Files:**

- Modify: `server/src/modules/auth/auth.controller.ts`
- Modify: `server/src/modules/auth/auth.routes.ts`
- Modify: `server/src/app.ts`
- Modify: `server/src/middleware/error-handler.ts`
- Modify: `server/tests/auth-routes.test.ts`
- Modify: `server/tests/error-handler.test.ts`

**Interfaces:**

- Consumes: `signInSchema`, `AuthService.signIn`/`getSession`, `createAuthenticate`.
- Produces: rutas `POST /auth/sign-in` y `GET /auth/me`; `createApp` acepta `authenticate`.

- [ ] **Step 1: Agregar los tests de ruta que fallan**

```typescript
// server/tests/auth-routes.test.ts (agregar al final)
describe('POST /auth/sign-in', () => {
  it('responde 200 con el token', async () => {
    const signIn = vi.fn().mockResolvedValue({
      accessToken: 'jwt-firmado',
      tokenType: 'Bearer',
      expiresIn: 28800,
    });
    const app = createApp({ authService: buildService({ signIn }) });

    const response = await request(app)
      .post('/auth/sign-in')
      .send({ email: 'ana@example.com', password: 'secreto123' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      accessToken: 'jwt-firmado',
      tokenType: 'Bearer',
      expiresIn: 28800,
    });
  });

  it('pasa al service el email normalizado', async () => {
    const signIn = vi.fn().mockResolvedValue({
      accessToken: 't',
      tokenType: 'Bearer',
      expiresIn: 28800,
    });
    const app = createApp({ authService: buildService({ signIn }) });

    await request(app)
      .post('/auth/sign-in')
      .send({ email: '  Ana@Example.COM  ', password: 'secreto123' });

    expect(signIn).toHaveBeenCalledWith({
      email: 'ana@example.com',
      password: 'secreto123',
    });
  });

  it('responde 400 si faltan campos', async () => {
    const app = createApp({ authService: buildService() });

    const response = await request(app).post('/auth/sign-in').send({});

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('propaga el 401 INVALID_CREDENTIALS genérico (Review Focus)', async () => {
    const signIn = vi.fn().mockRejectedValue(
      new AppError(
        401,
        'INVALID_CREDENTIALS',
        'El correo o la contraseña no son correctos.',
      ),
    );
    const app = createApp({ authService: buildService({ signIn }) });

    const response = await request(app)
      .post('/auth/sign-in')
      .send({ email: 'ana@example.com', password: 'mala' });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(response.body.error.message).toBe(
      'El correo o la contraseña no son correctos.',
    );
  });
});

describe('GET /auth/me', () => {
  it('responde 200 con la sesión y sin credenciales (Review Focus)', async () => {
    const session = {
      usuario: { id: 'usuario-1', personaId: 'persona-1' },
      persona: {
        id: 'persona-1',
        nombre: 'Ana',
        apellido: 'Pérez',
        email: 'ana@example.com',
      },
      roles: [{ id: 'rol-1', nombre: 'PACIENTE', idHospital: null }],
      permisos: [],
      hospitales: [],
    };
    const getSession = vi.fn().mockResolvedValue(session);
    const authenticate = (req: express.Request, res: express.Response, next: express.NextFunction) => {
      res.locals.auth = { usuarioId: 'usuario-1' };
      next();
    };
    const app = createApp({
      authService: buildService({ getSession }),
      authenticate,
    });

    const response = await request(app)
      .get('/auth/me')
      .set('Authorization', 'Bearer valido');

    expect(response.status).toBe(200);
    expect(response.body).toEqual(session);
    expect(JSON.stringify(response.body)).not.toContain('password');
    expect(getSession).toHaveBeenCalledWith('usuario-1');
  });
});
```

Agregar `import express from 'express';` y `getSession: vi.fn()` a `buildService`:

```typescript
// server/tests/auth-routes.test.ts (buildService)
function buildService(overrides: Partial<AuthService> = {}): AuthService {
  return {
    signUp: vi.fn(),
    checkDocumento: vi.fn(),
    checkEmail: vi.fn(),
    signIn: vi.fn(),
    getSession: vi.fn(),
    ...overrides,
  };
}
```

Actualizar el test de 500 en `server/tests/error-handler.test.ts`:

```typescript
// server/tests/error-handler.test.ts (último test, mensaje esperado)
expect(response.body).toEqual({
  error: {
    code: 'INTERNAL_ERROR',
    message: 'No se pudo completar la operación.',
  },
});
```

- [ ] **Step 2: Correr los tests y verificar que fallan**

Run (en `server/`): `npm test -- auth-routes error-handler`
Expected: FAIL — `signIn`/`getSession` no existen en `AuthService`, `signInSchema` no se usa y el mensaje `500` sigue siendo el de registro.

- [ ] **Step 3: Generalizar el mensaje 500**

```typescript
// server/src/middleware/error-handler.ts (dentro de mapError, retorno final)
return {
  status: 500,
  body: {
    error: {
      code: 'INTERNAL_ERROR',
      message: 'No se pudo completar la operación.',
    },
  },
};
```

- [ ] **Step 4: Extender el controller**

```typescript
// server/src/modules/auth/auth.controller.ts
import type { Request, Response } from 'express';

import type {
  AvailabilityInput,
  SignInInput,
  SignUpInput,
} from './auth.schemas.js';
import type { AuthService, AvailabilityResponse } from './auth.service.js';

export function createAuthController(service: AuthService) {
  return {
    async signUp(_req: Request, res: Response): Promise<void> {
      const input = res.locals.body as SignUpInput;
      const result = await service.signUp(input);
      res.status(201).json(result);
    },

    async availability(_req: Request, res: Response): Promise<void> {
      const input = res.locals.body as AvailabilityInput;
      const result: AvailabilityResponse = {};

      if (input.numeroDocumento !== undefined) {
        const { disponible } = await service.checkDocumento(
          input.numeroDocumento,
        );
        result.numeroDocumentoDisponible = disponible;
      }

      if (input.email !== undefined) {
        const { disponible } = await service.checkEmail(input.email);
        result.emailDisponible = disponible;
      }

      res.json(result);
    },

    async signIn(_req: Request, res: Response): Promise<void> {
      const input = res.locals.body as SignInInput;
      const result = await service.signIn(input);
      res.json(result);
    },

    async me(_req: Request, res: Response): Promise<void> {
      const auth = res.locals.auth as { usuarioId: string };
      const session = await service.getSession(auth.usuarioId);
      res.json(session);
    },
  };
}
```

- [ ] **Step 5: Extender las rutas**

```typescript
// server/src/modules/auth/auth.routes.ts
import { Router, type RequestHandler } from 'express';

import { validateBody } from '../../middleware/validate.js';
import { createAuthController } from './auth.controller.js';
import { availabilitySchema, signInSchema, signUpSchema } from './auth.schemas.js';
import type { AuthService } from './auth.service.js';

export function createAuthRouter(
  service: AuthService,
  authenticate: RequestHandler,
): Router {
  const controller = createAuthController(service);
  const router = Router();

  router.post('/sign-up', validateBody(signUpSchema), controller.signUp);
  router.post(
    '/availability',
    validateBody(availabilitySchema),
    controller.availability,
  );
  router.post('/sign-in', validateBody(signInSchema), controller.signIn);
  router.get('/me', authenticate, controller.me);

  return router;
}
```

- [ ] **Step 6: Inyectar `authenticate` en `app.ts`**

```typescript
// server/src/app.ts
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

export type AppDependencies = {
  authService?: AuthService;
  authenticate?: RequestHandler;
};

export function createApp({
  authService = createAuthService(authDependencies),
  authenticate = defaultAuthenticate,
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

  app.use(errorHandler);

  return app;
}

export const app = createApp();
```

> `auth.dependencies.ts` aún no exporta `authenticate`; se agrega en Task 8. Hasta entonces `npm test` de rutas fallará con import no resuelto. Ejecutar Task 8 antes de correr la suite completa, o adelantar el wiring de Task 8 Step 1.

- [ ] **Step 7: Correr los tests de rutas**

Run (en `server/`): `npm test -- auth-routes error-handler`
Expected: PASS (tras aplicar Task 8 Step 1 para el export de `authenticate`).

- [ ] **Step 8: Commit**

```bash
git add server/src/modules/auth/auth.controller.ts server/src/modules/auth/auth.routes.ts server/src/app.ts server/src/middleware/error-handler.ts server/tests/auth-routes.test.ts server/tests/error-handler.test.ts
git commit -m "feat(server): expose sign-in and me endpoints"
```

---

### Task 8: Wiring de dependencias y `.env.example`

**Files:**

- Modify: `server/src/modules/auth/auth.dependencies.ts`
- Modify: `server/.env.example`

**Interfaces:**

- Consumes: `createTokenService`, `durationToSeconds`, `env`, todos los repositorios de lectura, `createAuthenticate`, `createRequireRole`, `createRequireHospitalAccess`.
- Produces:
  - `authDependencies: AuthDependencies` completo.
  - `authenticate: RequestHandler`.
  - `usr` helpers `requireRole` / `requireHospitalAccess` construidos desde los repos de producción (para 004; no se monta ninguno todavía).

- [ ] **Step 1: Ampliar `auth.dependencies.ts`**

```typescript
// server/src/modules/auth/auth.dependencies.ts
import { db, withTransaction } from '../../db.js';
import { env } from '../../env.js';
import { createTokenService, durationToSeconds } from '../../lib/jwt.js';
import { argon2PasswordHasher } from '../../lib/password.js';
import { createAuthenticate } from '../../middleware/authenticate.js';
import { createHospitalRepository } from '../hospital/hospital.repository.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPermisoRepository } from '../permiso/permiso.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { createRolRepository } from '../rol/rol.repository.js';
import { createUsuarioPermisoRepository } from '../usuario/usuarioPermiso.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import type { AuthDependencies, TransactionRunner } from './auth.service.js';

const transaction: TransactionRunner = (fn) =>
  withTransaction((tx) =>
    fn({
      persona: createPersonaRepository(tx),
      usuario: createUsuarioRepository(tx),
      rol: createRolRepository(tx),
      usuarioRol: createUsuarioRolRepository(tx),
      paciente: createPacienteRepository(tx),
    }),
  );

const tokenService = createTokenService({
  secret: env.jwtSecret,
  expiresIn: env.jwtExpiresIn,
});

const usuarioRepository = createUsuarioRepository(db);
const usuarioRolRepository = createUsuarioRolRepository(db);

export const authDependencies: AuthDependencies = {
  transaction,
  hasher: argon2PasswordHasher,
  personaRepository: createPersonaRepository(db),
  usuarioRepository,
  usuarioRolRepository,
  usuarioPermisoRepository: createUsuarioPermisoRepository(db),
  permisoRepository: createPermisoRepository(db),
  hospitalRepository: createHospitalRepository(db),
  tokenService,
  expiresInSeconds: durationToSeconds(env.jwtExpiresIn),
};

export const authenticate = createAuthenticate({
  tokenService,
  usuarioRepository,
});

// Primitivas de autorización listas para 004 (no se montan en 003).
export const requireRole = createRequireRole(usuarioRolRepository);
export const requireHospitalAccess =
  createRequireHospitalAccess(usuarioRolRepository);
```

Agregar los imports de `createRequireRole`/`createRequireHospitalAccess` desde `../../middleware/authorize.js`.

- [ ] **Step 2: Actualizar `.env.example`**

```dotenv
# server/.env.example
PORT=
CORS_ORIGIN=
DATABASE_URL=
JWT_SECRET=
JWT_EXPIRES_IN=8h
```

- [ ] **Step 3: Correr toda la suite de server**

Run (en `server/`): `npm test`
Expected: PASS (ping, health, error-handler, password, jwt, auth-sign-in-schema, auth-service, auth-routes, auth-repositories, middleware-auth, repositories, migrations, seed-data).

- [ ] **Step 4: Typecheck, lint y formato**

Run (en `server/`): `npm run typecheck && npm run lint && npm run format:check`
Expected: PASS. Si `format:check` señala archivos, correr `npm run format`.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/auth/auth.dependencies.ts server/.env.example
git commit -m "feat(server): wire sign-in dependencies and env"
```

---

### Task 9: Tipos, token y servicio HTTP del client

**Files:**

- Modify: `client/src/types/auth.ts`
- Create: `client/src/lib/auth-token.ts`
- Modify: `client/src/lib/http.ts`
- Modify: `client/src/lib/validation/signUp.ts`
- Create: `client/src/lib/validation/signIn.ts`
- Modify: `client/src/services/auth.service.ts`

**Interfaces:**

- Consumes: `apiFetch` de `@/lib/http`.
- Produces:
  - `type SignInRequest = { email: string; password: string }`.
  - `type SignInResponse = { accessToken: string; tokenType: 'Bearer'; expiresIn: number }`.
  - `type SessionRol`, `type SessionHospital`, `type Session`.
  - `getToken()`, `setToken(token)`, `clearToken()`.
  - `validateSignIn(values): FieldErrors<SignInRequest>`.
  - `signIn(payload): Promise<SignInResponse>`, `getMe(): Promise<Session>`.
  - `EMAIL_PATTERN` exportado desde `validation/signUp.ts`.

- [ ] **Step 1: Ampliar `types/auth.ts`**

```typescript
// client/src/types/auth.ts (agregar al final)
export type SignInRequest = {
  email: string;
  password: string;
};

export type SignInResponse = {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
};

export type SessionRol = {
  id: string;
  nombre: string;
  idHospital: string | null;
};

export type SessionHospital = {
  id: string;
  nombre: string;
  roles: string[];
};

export type Session = {
  usuario: { id: string; personaId: string };
  persona: {
    id: string;
    nombre: string;
    apellido: string;
    email: string | null;
  };
  roles: SessionRol[];
  permisos: string[];
  hospitales: SessionHospital[];
};
```

- [ ] **Step 2: Crear `lib/auth-token.ts`**

```typescript
// client/src/lib/auth-token.ts
const TOKEN_KEY = 'curita.auth.token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}
```

- [ ] **Step 3: Inyectar el Bearer en `lib/http.ts`**

```typescript
// client/src/lib/http.ts
import { getToken } from '@/lib/auth-token';
import type { ApiErrorBody, ApiErrorDetail } from '@/types/api';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(
    status: number,
    code: string,
    message: string,
    details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`/api${path}`, { ...init, headers });
  const body = (await response.json()) as T | ApiErrorBody;

  if (!response.ok) {
    const error = (body as ApiErrorBody).error;
    throw new ApiError(
      response.status,
      error?.code ?? 'INTERNAL_ERROR',
      error?.message ?? 'No se pudo completar la operación.',
      error?.details ?? [],
    );
  }

  return body as T;
}
```

- [ ] **Step 4: Exportar `EMAIL_PATTERN` y crear `validation/signIn.ts`**

```typescript
// client/src/lib/validation/signUp.ts (línea del patrón)
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
```

```typescript
// client/src/lib/validation/signIn.ts
import { EMAIL_PATTERN } from '@/lib/validation/signUp';
import type { FieldErrors, SignInRequest } from '@/types/auth';

export function validateSignIn(
  values: SignInRequest,
): FieldErrors<SignInRequest> {
  const errors: FieldErrors<SignInRequest> = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = 'Ingresá tu correo electrónico.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Ingresá un correo válido.';
  }

  if (!values.password) {
    errors.password = 'Ingresá tu contraseña.';
  }

  return errors;
}
```

- [ ] **Step 5: Ampliar `services/auth.service.ts`**

```typescript
// client/src/services/auth.service.ts (agregar)
import type { SignInRequest, SignInResponse, Session } from '@/types/auth';

export function signIn(payload: SignInRequest): Promise<SignInResponse> {
  return apiFetch<SignInResponse>('/auth/sign-in', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getMe(): Promise<Session> {
  return apiFetch<Session>('/auth/me');
}
```

- [ ] **Step 6: Verificar y commit**

Run (en `client/`): `npm run typecheck && npm run lint`
Expected: PASS.

```bash
git add client/src/types/auth.ts client/src/lib/auth-token.ts client/src/lib/http.ts client/src/lib/validation/signUp.ts client/src/lib/validation/signIn.ts client/src/services/auth.service.ts
git commit -m "feat(client): add session types, token storage and auth service"
```

---

### Task 10: Hooks y resolución de landing

**Files:**

- Create: `client/src/hooks/useSignIn.ts`
- Create: `client/src/hooks/useMe.ts`
- Create: `client/src/lib/landing.ts`

**Interfaces:**

- Consumes: `signIn`, `getMe`, `Session`.
- Produces:
  - `useSignIn(): UseMutationResult<SignInResponse, Error, SignInRequest>`.
  - `useMe(enabled: boolean): UseQueryResult<Session, Error>` con `queryKey: ['auth', 'me']`.
  - `resolveLanding(session: Session): string`.

- [ ] **Step 1: Crear los hooks**

```typescript
// client/src/hooks/useSignIn.ts
import { useMutation } from '@tanstack/react-query';

import { signIn } from '@/services/auth.service';
import type { SignInRequest, SignInResponse } from '@/types/auth';

export function useSignIn() {
  return useMutation<SignInResponse, Error, SignInRequest>({
    mutationFn: signIn,
  });
}
```

```typescript
// client/src/hooks/useMe.ts
import { useQuery } from '@tanstack/react-query';

import { getMe } from '@/services/auth.service';
import type { Session } from '@/types/auth';

export function useMe(enabled: boolean) {
  return useQuery<Session, Error>({
    queryKey: ['auth', 'me'],
    queryFn: getMe,
    enabled,
    retry: false,
  });
}
```

- [ ] **Step 2: Crear `lib/landing.ts`**

```typescript
// client/src/lib/landing.ts
import type { Session } from '@/types/auth';

const SUPER_ADMIN = 'SUPER_ADMIN';
const PACIENTE = 'PACIENTE';

function tieneRolGlobal(session: Session, nombre: string): boolean {
  return session.roles.some(
    (rol) => rol.idHospital === null && rol.nombre === nombre,
  );
}

export function resolveLanding(session: Session): string {
  if (tieneRolGlobal(session, SUPER_ADMIN)) {
    return '/dashboard';
  }

  if (session.hospitales.length === 1) {
    return `/portal/${session.hospitales[0].id}`;
  }

  if (session.hospitales.length > 1) {
    return '/portal/select';
  }

  if (tieneRolGlobal(session, PACIENTE)) {
    return '/portal';
  }

  return '/sin-acceso';
}
```

- [ ] **Step 3: Verificar y commit**

Run (en `client/`): `npm run typecheck && npm run lint`
Expected: PASS.

```bash
git add client/src/hooks/useSignIn.ts client/src/hooks/useMe.ts client/src/lib/landing.ts
git commit -m "feat(client): add session hooks and landing resolver"
```

---

### Task 11: `AuthContext`

**Files:**

- Create: `client/src/context/AuthContext.tsx`
- Modify: `client/src/main.tsx`

**Interfaces:**

- Consumes: `getToken`, `setToken`, `clearToken`, `useMe`, `signIn` (service), `resolveLanding` (indirecto).
- Produces:
  - `type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'`.
  - `AuthProvider` y `useAuth(): { status: AuthStatus; session: Session | null; signIn: (input: SignInRequest) => Promise<Session>; signOut: () => void }`.

- [ ] **Step 1: Crear `AuthContext.tsx`**

```tsx
// client/src/context/AuthContext.tsx
import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useMe } from '@/hooks/useMe';
import { clearToken, getToken, setToken } from '@/lib/auth-token';
import { ApiError } from '@/lib/http';
import { getMe, signIn as signInRequest } from '@/services/auth.service';
import type { Session, SignInRequest } from '@/types/auth';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

type AuthContextValue = {
  status: AuthStatus;
  session: Session | null;
  signIn: (input: SignInRequest) => Promise<Session>;
  signOut: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasToken, setHasToken] = useState(() => getToken() !== null);
  const meQuery = useMe(hasToken);

  const signOut = useCallback(() => {
    clearToken();
    setHasToken(false);
    queryClient.removeQueries({ queryKey: ['auth', 'me'] });
  }, [queryClient]);

  // Un 401 UNAUTHENTICATED limpia el token y deja la sesión como no autenticada.
  useEffect(() => {
    if (
      meQuery.error instanceof ApiError &&
      meQuery.error.code === 'UNAUTHENTICATED'
    ) {
      signOut();
    }
  }, [meQuery.error, signOut]);

  const signIn = useCallback(
    async (input: SignInRequest) => {
      const { accessToken } = await signInRequest(input);
      setToken(accessToken);
      setHasToken(true);
      return queryClient.fetchQuery({
        queryKey: ['auth', 'me'],
        queryFn: getMe,
      });
    },
    [queryClient],
  );

  const session = meQuery.data ?? null;
  const status: AuthStatus = !hasToken
    ? 'unauthenticated'
    : meQuery.isPending
      ? 'loading'
      : session
        ? 'authenticated'
        : 'unauthenticated';

  const value = useMemo<AuthContextValue>(
    () => ({ status, session, signIn, signOut }),
    [status, session, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider.');
  }
  return context;
}
```

- [ ] **Step 2: Montar el provider en `main.tsx`**

```tsx
// client/src/main.tsx
import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';

import App from '@/App';
import { AuthProvider } from '@/context/AuthContext';
import { queryClient } from '@/lib/queryClient';

import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
```

- [ ] **Step 3: Verificar y commit**

Run (en `client/`): `npm run typecheck && npm run lint`
Expected: PASS.

```bash
git add client/src/context/AuthContext.tsx client/src/main.tsx
git commit -m "feat(client): add auth session context"
```

---

### Task 12: Áreas protegidas y cierre de sesión

**Files:**

- Create: `client/src/components/SessionPanel.tsx`
- Create: `client/src/pages/portal/PatientPortal.tsx`
- Create: `client/src/pages/portal/HospitalPortal.tsx`
- Create: `client/src/pages/portal/HospitalSelect.tsx`
- Create: `client/src/pages/dashboard/Dashboard.tsx`
- Create: `client/src/pages/SinAcceso.tsx`

**Interfaces:**

- Consumes: `useAuth`, `SessionPanel`.
- Produces: páginas placeholder con resumen de sesión y botón "Cerrar sesión".

- [ ] **Step 1: Crear `SessionPanel.tsx`**

```tsx
// client/src/components/SessionPanel.tsx
import { Button, Card } from '@heroui/react';
import { useNavigate } from 'react-router';

import { useAuth } from '@/context/AuthContext';
import type { ReactNode } from 'react';

type Props = {
  title: string;
  description: string;
  children?: ReactNode;
};

export function SessionPanel({ title, description, children }: Props) {
  const navigate = useNavigate();
  const { session, signOut } = useAuth();

  const handleSignOut = () => {
    signOut();
    navigate('/auth/sign-in', { replace: true });
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>{title}</Card.Title>
          <Card.Description>{description}</Card.Description>
        </Card.Header>
        <Card.Content className="space-y-4">
          {session ? (
            <div className="space-y-1 text-sm text-gray-600">
              <p>
                {session.persona.nombre} {session.persona.apellido}
              </p>
              <p>Roles: {session.roles.map((rol) => rol.nombre).join(', ') || '—'}</p>
            </div>
          ) : null}
          {children}
          <Button variant="ghost" className="w-full" onPress={handleSignOut}>
            Cerrar sesión
          </Button>
        </Card.Content>
      </Card>
    </main>
  );
}
```

- [ ] **Step 2: Crear las páginas**

```tsx
// client/src/pages/portal/PatientPortal.tsx
import { SessionPanel } from '@/components/SessionPanel';

function PatientPortal() {
  return (
    <SessionPanel
      title="Portal del paciente"
      description="Este es tu espacio como paciente."
    />
  );
}

export default PatientPortal;
```

```tsx
// client/src/pages/portal/HospitalPortal.tsx
import { Link, useParams } from 'react-router';

import { SessionPanel } from '@/components/SessionPanel';
import { useAuth } from '@/context/AuthContext';

function HospitalPortal() {
  const { session } = useAuth();
  const { hospitalId } = useParams();
  const hospital = session?.hospitales.find((item) => item.id === hospitalId);

  return (
    <SessionPanel
      title={hospital?.nombre ?? 'Portal del hospital'}
      description={
        hospital
          ? `Rol en este hospital: ${hospital.roles.join(', ') || '—'}`
          : 'Portal del hospital.'
      }
    >
      <Link className="block text-center text-sm text-primary" to="/portal/select">
        Cambiar de hospital
      </Link>
    </SessionPanel>
  );
}

export default HospitalPortal;
```

```tsx
// client/src/pages/portal/HospitalSelect.tsx
import { Link } from 'react-router';

import { SessionPanel } from '@/components/SessionPanel';
import { useAuth } from '@/context/AuthContext';

function HospitalSelect() {
  const { session } = useAuth();

  return (
    <SessionPanel
      title="Elegí un hospital"
      description="Tenés acceso a más de un hospital."
    >
      <ul className="space-y-2">
        {session?.hospitales.map((hospital) => (
          <li key={hospital.id}>
            <Link
              className="block rounded-md border p-2 text-center text-sm hover:bg-gray-50"
              to={`/portal/${hospital.id}`}
            >
              {hospital.nombre}
            </Link>
          </li>
        ))}
      </ul>
    </SessionPanel>
  );
}

export default HospitalSelect;
```

```tsx
// client/src/pages/dashboard/Dashboard.tsx
import { SessionPanel } from '@/components/SessionPanel';

function Dashboard() {
  return (
    <SessionPanel
      title="Panel de administración"
      description="Área global para SUPER_ADMIN."
    />
  );
}

export default Dashboard;
```

```tsx
// client/src/pages/SinAcceso.tsx
import { SessionPanel } from '@/components/SessionPanel';

function SinAcceso() {
  return (
    <SessionPanel
      title="Sin acceso"
      description="Tu cuenta no tiene un área asignada."
    />
  );
}

export default SinAcceso;
```

- [ ] **Step 3: Verificar typecheck, lint y formato**

Run (en `client/`): `npm run typecheck && npm run lint && npm run format:check`
Expected: PASS. Si `format:check` señala archivos, correr `npm run format`.

- [ ] **Step 4: Commit**

```bash
git add client/src/components/SessionPanel.tsx client/src/pages/portal client/src/pages/dashboard client/src/pages/SinAcceso.tsx
git commit -m "feat(client): add protected area placeholders and logout"
```

---

### Task 13: Página de inicio de sesión

**Files:**

- Create: `client/src/components/auth/SignInForm.tsx`
- Modify: `client/src/pages/auth/SignIn.tsx`
- Modify: `client/src/pages/Home.tsx`
- Create: `client/src/stories/SignInForm.stories.tsx`

**Interfaces:**

- Consumes: `useAuth`, `validateSignIn`, `resolveLanding`, `ApiError`, `PasswordField`.
- Produces: formulario de login y acceso desde la home.

- [ ] **Step 1: Crear `SignInForm.tsx`**

```tsx
// client/src/components/auth/SignInForm.tsx
import { Button, Input, Label, Spinner, TextField } from '@heroui/react';

import { PasswordField } from '@/components/auth/PasswordField';
import type { FieldErrors, SignInRequest } from '@/types/auth';

type Props = {
  values: SignInRequest;
  errors: FieldErrors<SignInRequest>;
  serverError: string | null;
  isSubmitting: boolean;
  onChange: (field: keyof SignInRequest, value: string) => void;
  onSubmit: () => void;
};

export function SignInForm({
  values,
  errors,
  serverError,
  isSubmitting,
  onChange,
  onSubmit,
}: Props) {
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      {serverError ? (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-600">
          {serverError}
        </p>
      ) : null}

      <TextField isRequired isInvalid={Boolean(errors.email)}>
        <Label>Correo electrónico</Label>
        <Input
          type="email"
          value={values.email}
          placeholder="tu@email.com"
          onChange={(event) => onChange('email', event.target.value)}
        />
        {errors.email ? (
          <p role="alert" className="text-sm text-danger">
            {errors.email}
          </p>
        ) : null}
      </TextField>

      <PasswordField
        label="Contraseña"
        value={values.password}
        error={errors.password}
        onChange={(value) => onChange('password', value)}
      />

      <Button type="submit" variant="primary" className="w-full" isDisabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Spinner size="sm" color="current" />
            Ingresando…
          </>
        ) : (
          'Iniciar sesión'
        )}
      </Button>
    </form>
  );
}
```

- [ ] **Step 2: Reemplazar `SignIn.tsx`**

```tsx
// client/src/pages/auth/SignIn.tsx
import { Card } from '@heroui/react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { SignInForm } from '@/components/auth/SignInForm';
import { useAuth } from '@/context/AuthContext';
import { resolveLanding } from '@/lib/landing';
import { ApiError } from '@/lib/http';
import { validateSignIn } from '@/lib/validation/signIn';
import type { FieldErrors, SignInRequest } from '@/types/auth';

const EMPTY: SignInRequest = { email: '', password: '' };

function SignIn() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [values, setValues] = useState<SignInRequest>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<SignInRequest>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const onChange = (field: keyof SignInRequest, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (previous[field] === undefined) {
        return previous;
      }
      const next = { ...previous };
      delete next[field];
      return next;
    });
    setServerError(null);
  };

  const onSubmit = async () => {
    const validation = validateSignIn(values);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await signIn(values);
      navigate(resolveLanding(session), { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'INVALID_CREDENTIALS') {
        setServerError('El correo o la contraseña no son correctos.');
      } else {
        setServerError('No se pudo iniciar sesión. Intentá de nuevo.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>Iniciar sesión</Card.Title>
          <Card.Description>
            Ingresá con tu correo y contraseña.
          </Card.Description>
        </Card.Header>
        <Card.Content>
          <SignInForm
            values={values}
            errors={errors}
            serverError={serverError}
            isSubmitting={isSubmitting}
            onChange={onChange}
            onSubmit={onSubmit}
          />
          <p className="mt-4 text-center text-sm text-gray-500">
            ¿No tenés cuenta?{' '}
            <Link className="text-primary" to="/auth/sign-up">
              Crear una cuenta
            </Link>
          </p>
        </Card.Content>
      </Card>
    </main>
  );
}

export default SignIn;
```

- [ ] **Step 3: Agregar acceso desde `Home.tsx`**

```tsx
// client/src/pages/Home.tsx (Card.Content, debajo del botón de crear cuenta)
<Button
  variant="ghost"
  className="w-full"
  onPress={() => navigate('/auth/sign-in')}
>
  Iniciar sesión
</Button>
```

- [ ] **Step 4: Crear stories**

```tsx
// client/src/stories/SignInForm.stories.tsx
import type { Meta, StoryObj } from '@storybook/react-vite';

import { SignInForm } from '@/components/auth/SignInForm';

const meta = {
  title: 'Auth/Formulario de inicio de sesión',
  component: SignInForm,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
} satisfies Meta<typeof SignInForm>;

export default meta;
type Story = StoryObj<typeof meta>;

const base = {
  values: { email: '', password: '' },
  errors: {},
  serverError: null,
  isSubmitting: false,
  onChange: () => {},
  onSubmit: () => {},
};

export const Inicial: Story = { args: base };

export const ConErrores: Story = {
  args: {
    ...base,
    values: { email: 'no-es-email', password: '' },
    errors: {
      email: 'Ingresá un correo válido.',
      password: 'Ingresá tu contraseña.',
    },
  },
};

export const CredencialesInvalidas: Story = {
  args: {
    ...base,
    values: { email: 'ana@example.com', password: 'mala' },
    serverError: 'El correo o la contraseña no son correctos.',
  },
};

export const Enviando: Story = {
  args: {
    ...base,
    values: { email: 'ana@example.com', password: 'secreto123' },
    isSubmitting: true,
  },
};
```

- [ ] **Step 5: Verificar y commit**

Run (en `client/`): `npm run typecheck && npm run lint`
Expected: PASS.

```bash
git add client/src/components/auth/SignInForm.tsx client/src/pages/auth/SignIn.tsx client/src/pages/Home.tsx client/src/stories/SignInForm.stories.tsx
git commit -m "feat(client): add sign-in page and form"
```

---

### Task 14: Guards y árbol de rutas

**Files:**

- Create: `client/src/routes/guards.tsx`
- Modify: `client/src/routes/AppRoutes.tsx`

**Interfaces:**

- Consumes: `useAuth`, `resolveLanding`, `Session`, `Spinner`.
- Produces: `RequireAuth`, `RequireGuest`, `RequireArea`, `HospitalGuard`; rutas `/portal`, `/portal/select`, `/portal/:hospitalId`, `/dashboard`, `/sin-acceso`.

- [ ] **Step 1: Crear `guards.tsx`**

```tsx
// client/src/routes/guards.tsx
import { Spinner } from '@heroui/react';
import { Navigate, Outlet, useParams } from 'react-router';

import { useAuth } from '@/context/AuthContext';
import { resolveLanding } from '@/lib/landing';
import type { Session } from '@/types/auth';

type Area = 'portal' | 'staff' | 'dashboard';

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner />
    </div>
  );
}

function tieneRolGlobal(session: Session, nombre: string): boolean {
  return session.roles.some(
    (rol) => rol.idHospital === null && rol.nombre === nombre,
  );
}

function puedeAcceder(session: Session, area: Area): boolean {
  if (area === 'dashboard') {
    return tieneRolGlobal(session, 'SUPER_ADMIN');
  }
  if (area === 'portal') {
    return tieneRolGlobal(session, 'PACIENTE');
  }
  return session.hospitales.length > 0;
}

export function RequireAuth() {
  const { status } = useAuth();

  if (status === 'loading') {
    return <Loading />;
  }
  if (status === 'unauthenticated') {
    return <Navigate to="/auth/sign-in" replace />;
  }
  return <Outlet />;
}

export function RequireGuest() {
  const { status, session } = useAuth();

  if (status === 'loading') {
    return <Loading />;
  }
  if (status === 'authenticated' && session) {
    return <Navigate to={resolveLanding(session)} replace />;
  }
  return <Outlet />;
}

export function RequireArea({ area }: { area: Area }) {
  const { session } = useAuth();

  if (!session) {
    return <Navigate to="/auth/sign-in" replace />;
  }
  if (!puedeAcceder(session, area)) {
    return <Navigate to={resolveLanding(session)} replace />;
  }
  return <Outlet />;
}

export function HospitalGuard() {
  const { session } = useAuth();
  const { hospitalId } = useParams();

  if (!session) {
    return <Navigate to="/auth/sign-in" replace />;
  }
  const tieneAcceso = session.hospitales.some(
    (hospital) => hospital.id === hospitalId,
  );
  if (!tieneAcceso) {
    return <Navigate to={resolveLanding(session)} replace />;
  }
  return <Outlet />;
}
```

- [ ] **Step 2: Reemplazar `AppRoutes.tsx`**

```tsx
// client/src/routes/AppRoutes.tsx
import { Route, Routes } from 'react-router';

import Home from '@/pages/Home';
import NotFound from '@/pages/NotFound';
import SinAcceso from '@/pages/SinAcceso';
import SignIn from '@/pages/auth/SignIn';
import SignUp from '@/pages/auth/SignUp';
import Dashboard from '@/pages/dashboard/Dashboard';
import HospitalPortal from '@/pages/portal/HospitalPortal';
import HospitalSelect from '@/pages/portal/HospitalSelect';
import PatientPortal from '@/pages/portal/PatientPortal';
import {
  HospitalGuard,
  RequireArea,
  RequireAuth,
  RequireGuest,
} from '@/routes/guards';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />

      <Route element={<RequireGuest />}>
        <Route path="/auth/sign-up" element={<SignUp />} />
        <Route path="/auth/sign-in" element={<SignIn />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route path="/sin-acceso" element={<SinAcceso />} />

        <Route element={<RequireArea area="dashboard" />}>
          <Route path="/dashboard" element={<Dashboard />} />
        </Route>

        <Route element={<RequireArea area="portal" />}>
          <Route path="/portal" element={<PatientPortal />} />
        </Route>

        <Route element={<RequireArea area="staff" />}>
          <Route path="/portal/select" element={<HospitalSelect />} />
          <Route element={<HospitalGuard />}>
            <Route path="/portal/:hospitalId" element={<HospitalPortal />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
```

- [ ] **Step 3: Verificar y commit**

Run (en `client/`): `npm run typecheck && npm run lint`
Expected: PASS.

```bash
git add client/src/routes/guards.tsx client/src/routes/AppRoutes.tsx
git commit -m "feat(client): protect routes with auth and area guards"
```

---

### Task 15: Verificación final y e2e manual

**Files:** ninguno (verificación).

**Interfaces:**

- Consumes: todo lo anterior.
- Produces: evidencia de que la suite completa, el typecheck, el lint y el flujo end-to-end funcionan.

- [ ] **Step 1: Suite completa del server**

Run (en `server/`): `npm test`
Expected: PASS, sin tests fallidos.

- [ ] **Step 2: Calidad del server**

Run (en `server/`): `npm run typecheck && npm run lint && npm run format:check`
Expected: PASS.

- [ ] **Step 3: Calidad del client**

Run (en `client/`): `npm run lint && npm run typecheck && npm run format:check`
Expected: PASS.

- [ ] **Step 4: Storybook del formulario**

Run (en `client/`): `npm run storybook`
Expected: la historia `Auth/Formulario de inicio de sesión` renderiza los 4 estados sin errores de consola.

- [ ] **Step 5: E2E manual**

Run (raíz): `docker compose up -d db`; (en `server/`): `npm run db:migrate && npm run dev`; (en `client/`): `npm run dev`. Con un usuario registrado (sign-up) habilitado:

1. Ir a `/auth/sign-in`, enviar credenciales correctas → redirige a `/portal` (PACIENTE).
2. Recargar `/portal` → la sesión persiste (token en `localStorage`) y no pide credenciales.
3. Cerrar sesión → vuelve a `/auth/sign-in`; entrar a `/portal` redirige a sign-in.
4. Enviar contraseña incorrecta y un email inexistente → mismo mensaje genérico, sin distinguir el motivo.
5. `psql`: `UPDATE usuario SET fecha_baja = now() WHERE id = '<id>'`; con el token aún en `localStorage`, llamar `GET /api/auth/me` → `401 UNAUTHENTICATED` y el client limpia la sesión (Review Focus, cuenta inactiva).

- [ ] **Step 6: Commit de cierre (si hubo ajustes de formato)**

```bash
git add -A
git commit -m "chore(repo): finalize sign-in verification"
```

---

## Notas de ejecución

- **Orden e imports entre tasks:** Task 7 monta `createAuthRouter(service, authenticate)` y `app.ts` importa `authenticate` de `auth.dependencies.ts`, que se exporta en Task 8. Si se ejecuta Task 7 de forma aislada, adelantar el Step 1 de Task 8 para que compile antes de correr los tests de rutas.
- **Dependencia de rutas:** Task 14 (`AppRoutes.tsx`) importa las páginas de Task 12 y la página de Task 13; ejecutar Tasks 12 y 13 antes de verificar Task 14.
- **Sin Postgres:** salvo el e2e de Task 15, todas las verificaciones corren con repos fake y no requieren base de datos.
- **Roles del seed:** el login de un usuario recién registrado devuelve `roles = [PACIENTE]` global, `permisos = []` y `hospitales = []`, por lo que `resolveLanding` lo manda a `/portal`. Para probar `/dashboard`, `/portal/:id` y `/portal/select` hay que sembrar asignaciones `SUPER_ADMIN`/`MEDICO`/`HOSPITAL_ADMIN` a mano o vía 004.
- **No hay endpoint de sign-out:** el cierre de sesión es del lado cliente (JWT stateless). El backend revalida `fecha_baja` en cada request para el estado de la cuenta.
