# Roles base y asignación por defecto — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sembrar el catálogo de roles, habilitar asignaciones globales y hacer que `POST /auth/sign-up` cree `persona`, `usuario`, la asignación `PACIENTE` global y la fila `paciente` de forma atómica.

**Architecture:** Se cambia el esquema de `usuario_rol`/`usuario_permiso` a UUID PK con `id_hospital` nullable y un índice único parcial sobre filas activas. El catálogo de roles se siembra por migración versionada. El `auth.service` orquesta las cuatro escrituras dentro de la transacción existente (`withTransaction`), con nuevos repositorios `rol`, `usuarioRol` y `paciente`.

**Tech Stack:** Node.js, Express 5, TypeScript (ESM, NodeNext), Drizzle ORM, PostgreSQL 17, Zod v4, argon2, Vitest + supertest + `@faker-js/faker`.

**Spec:** `docs/specs/002-roles-base.md` · **Flujo:** `docs/flows/002-roles-base.md`

## Global Constraints

- TypeScript `strict` en todos los paquetes.
- Los imports relativos en `server` terminan en `.js` (NodeNext).
- Code identifiers en inglés; nombres de tablas/columnas, docs y copy en español `snake_case`.
- No importar Express en `services` ni `repositories`.
- Prettier: single quotes, semicolons, trailing commas. Correr `npm run format` antes de terminar.
- Conventional Commits; scope = paquete (`server`).
- Tests de `server`: Vitest + supertest, en `server/tests/**/*.test.ts`. Unit tests con repos fake y `@faker-js/faker`; sin Postgres real.
- Los roles se referencian por `rol.nombre` (UNIQUE); no se hardcodean UUIDs.
- No se edita ninguna migración ya aplicada.
- `permiso_rol` no se modifica en esta historia.
- El contrato de `POST /auth/sign-up` no cambia.

## Review Focus

- **Reasignación tras baja lógica:** dar de baja una asignación (`fecha_baja NOT NULL`) y volver a crear el mismo `(usuario, rol, hospital)` activo no debe fallar por el índice único. Test SQL en Task 1, Step 6.
- **Rol global duplicado:** dos asignaciones activas idénticas con `id_hospital NULL` deben quedar bloqueadas por `NULLS NOT DISTINCT`. Test SQL en Task 1, Step 7.
- **Seed faltante:** con el rol `PACIENTE` ausente, el registro debe responder `500 REQUIRED_ROLE_MISSING` y no crear `usuario_rol` ni `paciente`. Test en Task 6.
- **Backfill:** no debe duplicar ni tocar usuarios con asignación activa; reejecutarlo es inocuo. Verificación en Task 3.
- **Contrato:** la respuesta de sign-up conserva sus campos y no expone roles, permisos ni `password_hash`. Tests existentes de `auth-service` en Task 6.

## File Structure

- Modify: `server/src/db/schema/usuario_rol.ts` — `id` PK, `id_hospital` nullable, índice único parcial.
- Modify: `server/src/db/schema/usuario_permiso.ts` — ídem.
- Create: `server/src/db/migrations/0001_*.sql` — migración de esquema.
- Create: `server/src/db/migrations/0002_seed_roles.sql` — seed idempotente.
- Create: `server/src/db/migrations/0003_backfill_paciente.sql` — backfill idempotente.
- Create: `server/src/modules/rol/rol.constants.ts` — nombres de rol.
- Create: `server/src/modules/rol/rol.repository.ts` — búsqueda de rol por nombre.
- Create: `server/src/modules/usuario/usuarioRol.repository.ts` — alta de asignación.
- Create: `server/src/modules/paciente/paciente.repository.ts` — alta de paciente.
- Modify: `server/src/modules/auth/auth.service.ts` — `signUp` asigna `PACIENTE` + crea `paciente`.
- Modify: `server/src/modules/auth/auth.dependencies.ts` — inyecta los nuevos repos.
- Modify: `server/tests/auth-service.test.ts` — fakes y casos nuevos.

---

### Task 1: Esquema de asignaciones globales + migración

**Files:**

- Modify: `server/src/db/schema/usuario_rol.ts`
- Modify: `server/src/db/schema/usuario_permiso.ts`
- Create: `server/src/db/migrations/0001_*.sql` (generado por Drizzle Kit)

**Interfaces:**

- Consumes: nada.
- Produces: tablas `usuario_rol` y `usuario_permiso` con `id` UUID PK, `id_hospital` nullable e índice único parcial `*_asignacion_activa_idx`. Permiten `insert().values({ idUsuario, idRol, idHospital: null })`.

- [ ] **Step 1: Reescribir el schema de `usuario_rol`**

```typescript
// server/src/db/schema/usuario_rol.ts
import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';
import { rol } from './rol.js';
import { usuario } from './usuario.js';

export const usuarioRol = pgTable(
  'usuario_rol',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idUsuario: uuid('id_usuario')
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    idRol: uuid('id_rol')
      .notNull()
      .references(() => rol.id, { onDelete: 'cascade' }),
    idHospital: uuid('id_hospital').references(() => hospital.id, {
      onDelete: 'cascade',
    }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('usuario_rol_asignacion_activa_idx')
      .on(table.idUsuario, table.idRol, table.idHospital)
      .nullsNotDistinct()
      .where(sql`${table.fechaBaja} is null`),
  ],
);
```

- [ ] **Step 2: Reescribir el schema de `usuario_permiso`**

```typescript
// server/src/db/schema/usuario_permiso.ts
import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';
import { permiso } from './permiso.js';
import { usuario } from './usuario.js';

export const usuarioPermiso = pgTable(
  'usuario_permiso',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idUsuario: uuid('id_usuario')
      .notNull()
      .references(() => usuario.id, { onDelete: 'cascade' }),
    idPermiso: uuid('id_permiso')
      .notNull()
      .references(() => permiso.id, { onDelete: 'cascade' }),
    idHospital: uuid('id_hospital').references(() => hospital.id, {
      onDelete: 'cascade',
    }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('usuario_permiso_asignacion_activa_idx')
      .on(table.idUsuario, table.idPermiso, table.idHospital)
      .nullsNotDistinct()
      .where(sql`${table.fechaBaja} is null`),
  ],
);
```

- [ ] **Step 3: Generar la migración**

Run (en `server/`): `npm run db:generate`
Expected: se crea `server/src/db/migrations/0001_*.sql` y se actualiza `meta/`.

- [ ] **Step 4: Revisar la migración generada**

El SQL debe contener, para cada tabla:

```sql
ALTER TABLE "usuario_rol" ADD COLUMN "id" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "usuario_rol" DROP CONSTRAINT "usuario_rol_id_usuario_id_rol_id_hospital_pk";--> statement-breakpoint
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_id_pk" PRIMARY KEY("id");--> statement-breakpoint
ALTER TABLE "usuario_rol" ALTER COLUMN "id_hospital" DROP NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "usuario_rol_asignacion_activa_idx" ON "usuario_rol" USING btree ("id_usuario","id_rol","id_hospital") NULLS NOT DISTINCT WHERE "fecha_baja" IS NULL;
```

Si Drizzle Kit no emitiera `NULLS NOT DISTINCT` o el `WHERE`, reemplazar esa última sentencia por la de arriba a mano (la migración todavía no fue aplicada, editarla es válido). Repetir el bloque para `usuario_permiso`.

- [ ] **Step 5: Aplicar y verificar tipos**

Run (en `server/`): `npm run db:migrate && npm run typecheck`
Expected: migración aplicada sin errores; typecheck PASS. (Requiere Postgres local; ver `docker compose up -d db` desde la raíz.)

- [ ] **Step 6: Verificar la reasignación tras baja lógica (Review Focus)**

Con un `usuario`, un `rol` y un `hospital` existentes, ejecutar en `psql`:

```sql
INSERT INTO usuario_rol (id_usuario, id_rol, id_hospital) VALUES (:u, :r, :h);
UPDATE usuario_rol SET fecha_baja = now() WHERE id_usuario = :u AND id_rol = :r AND id_hospital = :h;
INSERT INTO usuario_rol (id_usuario, id_rol, id_hospital) VALUES (:u, :r, :h);
SELECT count(*) FROM usuario_rol WHERE id_usuario = :u AND id_rol = :r AND id_hospital = :h;
```

Expected: ambos `INSERT` tienen éxito y `count(*) = 2` (una activa, una dada de baja).

- [ ] **Step 7: Verificar la unicidad del rol global (Review Focus)**

```sql
INSERT INTO usuario_rol (id_usuario, id_rol, id_hospital) VALUES (:u, :r, NULL);
INSERT INTO usuario_rol (id_usuario, id_rol, id_hospital) VALUES (:u, :r, NULL);
```

Expected: el segundo `INSERT` falla con violación del índice único
`usuario_rol_asignacion_activa_idx`.

- [ ] **Step 8: Commit**

```bash
git add server/src/db/schema/usuario_rol.ts server/src/db/schema/usuario_permiso.ts server/src/db/migrations
git commit -m "feat(server): allow global role assignments in schema"
```

---

### Task 2: Seed del catálogo de roles

**Files:**

- Create: `server/src/db/migrations/0002_seed_roles.sql` (generado como custom)

**Interfaces:**

- Consumes: tabla `rol` de Task 1.
- Produces: los 7 roles iniciales, consultables por `rol.nombre`.

- [ ] **Step 1: Crear la migración custom**

Run (en `server/`): `npm run db:generate -- --custom --name=seed_roles`
Expected: se crea `server/src/db/migrations/0002_seed_roles.sql` vacío con su entrada en el journal.

- [ ] **Step 2: Completar el seed**

```sql
INSERT INTO "rol" ("nombre", "descripcion") VALUES
  ('SUPER_ADMIN',     'Administración global del sistema'),
  ('HOSPITAL_ADMIN',  'Administración de un hospital'),
  ('MEDICO',          'Atención médica, turnos y recetas'),
  ('ENFERMERO',       'Funciones propias de enfermería y atención'),
  ('RECEPCIONISTA',   'Gestión operativa de pacientes y turnos'),
  ('PACIENTE',        'Gestión de sus datos, turnos y acceso a su información'),
  ('AUDITOR',         'Consulta de información y auditoría, sin modificar datos')
ON CONFLICT ("nombre") DO NOTHING;
```

- [ ] **Step 3: Aplicar y verificar**

Run (en `server/`): `npm run db:migrate`
Luego en `psql`: `SELECT nombre FROM rol ORDER BY nombre;`
Expected: los 7 roles. Reejecutar el `INSERT` de Step 2 y volver a contar: sigue en 7 (idempotente).

- [ ] **Step 4: Commit**

```bash
git add server/src/db/migrations
git commit -m "feat(server): seed initial roles"
```

---

### Task 3: Backfill de usuarios existentes sin rol

**Files:**

- Create: `server/src/db/migrations/0003_backfill_paciente.sql` (generado como custom)

**Interfaces:**

- Consumes: `usuario` y `rol` (Task 2).
- Produces: una asignación `(usuario, PACIENTE, NULL)` por cada usuario sin asignación activa.

- [ ] **Step 1: Crear la migración custom**

Run (en `server/`): `npm run db:generate -- --custom --name=backfill_paciente`
Expected: se crea `server/src/db/migrations/0003_backfill_paciente.sql`.

- [ ] **Step 2: Completar el backfill**

```sql
INSERT INTO "usuario_rol" ("id_usuario", "id_rol", "id_hospital")
SELECT u."id", r."id", NULL
FROM "usuario" u
CROSS JOIN "rol" r
WHERE r."nombre" = 'PACIENTE'
  AND NOT EXISTS (
    SELECT 1
    FROM "usuario_rol" ur
    WHERE ur."id_usuario" = u."id"
      AND ur."fecha_baja" IS NULL
  )
ON CONFLICT DO NOTHING;
```

- [ ] **Step 3: Aplicar y verificar (Review Focus)**

Run (en `server/`): `npm run db:migrate`
Luego en `psql`:

```sql
SELECT count(*) FROM usuario u
WHERE NOT EXISTS (
  SELECT 1 FROM usuario_rol ur
  WHERE ur.id_usuario = u.id AND ur.fecha_baja IS NULL
);
```

Expected: `0`. Reejecutar el `INSERT` de Step 2 y confirmar que `SELECT count(*) FROM usuario_rol;` no cambia (idempotente); un usuario con una asignación activa previa no recibe otra.

- [ ] **Step 4: Commit**

```bash
git add server/src/db/migrations
git commit -m "feat(server): backfill PACIENTE role for existing users"
```

---

### Task 4: Constantes y repositorio de rol

**Files:**

- Create: `server/src/modules/rol/rol.constants.ts`
- Create: `server/src/modules/rol/rol.repository.ts`

**Interfaces:**

- Consumes: `Executor` de `../../db.js`, tabla `rol`.
- Produces:
  - `const ROLES` (objeto `as const`) con las 7 claves.
  - `type RolNombre = (typeof ROLES)[keyof typeof ROLES]`.
  - `interface RolRepository { buscarPorNombre(nombre: string): Promise<{ id: string } | undefined> }`.
  - `function createRolRepository(executor: Executor): RolRepository`.

- [ ] **Step 1: Crear las constantes**

```typescript
// server/src/modules/rol/rol.constants.ts
export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  HOSPITAL_ADMIN: 'HOSPITAL_ADMIN',
  MEDICO: 'MEDICO',
  ENFERMERO: 'ENFERMERO',
  RECEPCIONISTA: 'RECEPCIONISTA',
  PACIENTE: 'PACIENTE',
  AUDITOR: 'AUDITOR',
} as const;

export type RolNombre = (typeof ROLES)[keyof typeof ROLES];
```

- [ ] **Step 2: Crear el repositorio**

```typescript
// server/src/modules/rol/rol.repository.ts
import { eq } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { rol } from '../../db/schema/index.js';

export interface RolRepository {
  buscarPorNombre(nombre: string): Promise<{ id: string } | undefined>;
}

export function createRolRepository(executor: Executor): RolRepository {
  return {
    async buscarPorNombre(nombre) {
      const [row] = await executor
        .select({ id: rol.id })
        .from(rol)
        .where(eq(rol.nombre, nombre))
        .limit(1);
      return row;
    },
  };
}
```

- [ ] **Step 3: Verificar tipos**

Run (en `server/`): `npm run typecheck`
Expected: PASS sin errores.

- [ ] **Step 4: Commit**

```bash
git add server/src/modules/rol
git commit -m "feat(server): add rol repository and role constants"
```

---

### Task 5: Repositorios de asignación y de paciente

**Files:**

- Create: `server/src/modules/usuario/usuarioRol.repository.ts`
- Create: `server/src/modules/paciente/paciente.repository.ts`

**Interfaces:**

- Consumes: `Executor`, tablas `usuario_rol` y `paciente`.
- Produces:
  - `type CreateUsuarioRolInput = { idUsuario: string; idRol: string; idHospital: string | null }`.
  - `interface UsuarioRolRepository { asignar(input: CreateUsuarioRolInput): Promise<void> }`.
  - `function createUsuarioRolRepository(executor: Executor): UsuarioRolRepository`.
  - `type CreatePacienteInput = { personaId: string; obraSocial?: string | null }`.
  - `interface PacienteRepository { crear(input: CreatePacienteInput): Promise<{ personaId: string }> }`.
  - `function createPacienteRepository(executor: Executor): PacienteRepository`.

- [ ] **Step 1: Crear el repositorio de asignación**

```typescript
// server/src/modules/usuario/usuarioRol.repository.ts
import type { Executor } from '../../db.js';
import { usuarioRol } from '../../db/schema/index.js';

export type CreateUsuarioRolInput = {
  idUsuario: string;
  idRol: string;
  idHospital: string | null;
};

export interface UsuarioRolRepository {
  asignar(input: CreateUsuarioRolInput): Promise<void>;
}

export function createUsuarioRolRepository(
  executor: Executor,
): UsuarioRolRepository {
  return {
    async asignar(input) {
      await executor.insert(usuarioRol).values(input);
    },
  };
}
```

- [ ] **Step 2: Crear el repositorio de paciente**

```typescript
// server/src/modules/paciente/paciente.repository.ts
import type { Executor } from '../../db.js';
import { paciente } from '../../db/schema/index.js';

export type CreatePacienteInput = {
  personaId: string;
  obraSocial?: string | null;
};

export interface PacienteRepository {
  crear(input: CreatePacienteInput): Promise<{ personaId: string }>;
}

export function createPacienteRepository(
  executor: Executor,
): PacienteRepository {
  return {
    async crear({ personaId, obraSocial = null }) {
      const [row] = await executor
        .insert(paciente)
        .values({ idPersona: personaId, obraSocial })
        .returning({ personaId: paciente.idPersona });
      return row;
    },
  };
}
```

- [ ] **Step 3: Verificar tipos**

Run (en `server/`): `npm run typecheck`
Expected: PASS sin errores.

- [ ] **Step 4: Commit**

```bash
git add server/src/modules/usuario/usuarioRol.repository.ts server/src/modules/paciente/paciente.repository.ts
git commit -m "feat(server): add usuarioRol and paciente repositories"
```

---

### Task 6: Sign-up asigna `PACIENTE` y crea `paciente` (TDD)

**Files:**

- Modify: `server/src/modules/auth/auth.service.ts`
- Modify: `server/tests/auth-service.test.ts`

**Interfaces:**

- Consumes: `RolRepository`, `UsuarioRolRepository`, `PacienteRepository`, `ROLES.PACIENTE`, `AppError`.
- Produces:
  - `type RepositoryContext = { persona: PersonaRepository; usuario: UsuarioRepository; rol: RolRepository; usuarioRol: UsuarioRolRepository; paciente: PacienteRepository }`.
  - `signUp` sigue devolviendo `SignUpResult` sin cambios.

- [ ] **Step 1: Actualizar `buildDeps` y agregar los tests que fallan**

Reemplazar el bloque `buildDeps` de `server/tests/auth-service.test.ts` y agregar los dos casos nuevos al `describe('authService.signUp')`:

```typescript
// server/tests/auth-service.test.ts (imports agregados)
import type { PacienteRepository } from '../src/modules/paciente/paciente.repository.js';
import type { RolRepository } from '../src/modules/rol/rol.repository.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

function buildDeps(overrides?: {
  persona?: Partial<PersonaRepository>;
  usuario?: Partial<UsuarioRepository>;
  rol?: Partial<RolRepository>;
  usuarioRol?: Partial<UsuarioRolRepository>;
  paciente?: Partial<PacienteRepository>;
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
    crear: vi
      .fn()
      .mockResolvedValue({ id: 'usuario-1', personaId: 'persona-1' }),
    ...overrides?.usuario,
  };
  const rol: RolRepository = {
    buscarPorNombre: vi.fn().mockResolvedValue({ id: 'rol-paciente' }),
    ...overrides?.rol,
  };
  const usuarioRol: UsuarioRolRepository = {
    asignar: vi.fn().mockResolvedValue(undefined),
    ...overrides?.usuarioRol,
  };
  const paciente: PacienteRepository = {
    crear: vi.fn().mockResolvedValue({ personaId: 'persona-1' }),
    ...overrides?.paciente,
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
  };
  const deps: AuthDependencies = {
    transaction,
    hasher,
    personaRepository: persona,
  };
  const service = createAuthService(deps);
  return { service, persona, usuario, rol, usuarioRol, paciente, hasher };
}
```

```typescript
// server/tests/auth-service.test.ts (nuevos casos)
it('asigna PACIENTE global y crea paciente en la misma transacción', async () => {
  const { service, usuarioRol, paciente } = buildDeps();

  await service.signUp(input);

  expect(usuarioRol.asignar).toHaveBeenCalledWith({
    idUsuario: 'usuario-1',
    idRol: 'rol-paciente',
    idHospital: null,
  });
  expect(paciente.crear).toHaveBeenCalledWith({ personaId: 'persona-1' });
});

it('falla con 500 si el rol PACIENTE no está sembrado', async () => {
  const { service, usuarioRol, paciente } = buildDeps({
    rol: { buscarPorNombre: vi.fn().mockResolvedValue(undefined) },
  });

  await expect(service.signUp(input)).rejects.toMatchObject({
    status: 500,
    code: 'REQUIRED_ROLE_MISSING',
  });
  expect(usuarioRol.asignar).not.toHaveBeenCalled();
  expect(paciente.crear).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run (en `server/`): `npm test -- auth-service`
Expected: FAIL — `RepositoryContext` no acepta `rol`/`usuarioRol`/`paciente` y `signUp` no los llama.

- [ ] **Step 3: Extender `RepositoryContext` y `signUp`**

```typescript
// server/src/modules/auth/auth.service.ts (imports y tipo)
import { AppError } from '../../lib/http-error.js';
import type { PasswordHasher } from '../../lib/password.js';
import { ROLES } from '../rol/rol.constants.js';
import type { RolRepository } from '../rol/rol.repository.js';
import type { PacienteRepository } from '../paciente/paciente.repository.js';
import type { PersonaRepository } from '../persona/persona.repository.js';
import type { UsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import type { UsuarioRepository } from '../usuario/usuario.repository.js';
import type { SignUpInput } from './auth.schemas.js';

export type RepositoryContext = {
  persona: PersonaRepository;
  usuario: UsuarioRepository;
  rol: RolRepository;
  usuarioRol: UsuarioRolRepository;
  paciente: PacienteRepository;
};
```

```typescript
// server/src/modules/auth/auth.service.ts (dentro de transaction en signUp)
const usuarioCreado = await usuario.crear({
  personaId: personaCreada.id,
  passwordHash,
});

const rolPaciente = await rol.buscarPorNombre(ROLES.PACIENTE);
if (!rolPaciente) {
  throw new AppError(
    500,
    'REQUIRED_ROLE_MISSING',
    'No se pudo completar el registro.',
  );
}

await usuarioRol.asignar({
  idUsuario: usuarioCreado.id,
  idRol: rolPaciente.id,
  idHospital: null,
});

await paciente.crear({ personaId: personaCreada.id });

return {
  id: usuarioCreado.id,
  personaId: personaCreada.id,
  nombre: input.nombre,
  apellido: input.apellido,
  numeroDocumento: input.numeroDocumento,
  email: input.email,
};
```

- [ ] **Step 4: Correr el test y verificar que pasa**

Run (en `server/`): `npm test -- auth-service`
Expected: PASS (incluye los casos previos y los dos nuevos).

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/auth/auth.service.ts server/tests/auth-service.test.ts
git commit -m "feat(server): assign default PACIENTE role on sign-up"
```

---

### Task 7: Wiring de dependencias y verificación final

**Files:**

- Modify: `server/src/modules/auth/auth.dependencies.ts`

**Interfaces:**

- Consumes: `createRolRepository`, `createUsuarioRolRepository`, `createPacienteRepository`.
- Produces: `authDependencies` de producción con el `transaction` que expone los 5 repositorios.

- [ ] **Step 1: Inyectar los nuevos repositorios**

```typescript
// server/src/modules/auth/auth.dependencies.ts
import { db, withTransaction } from '../../db.js';
import { argon2PasswordHasher } from '../../lib/password.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { createRolRepository } from '../rol/rol.repository.js';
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

const personaRepository = createPersonaRepository(db);

export const authDependencies: AuthDependencies = {
  transaction,
  hasher: argon2PasswordHasher,
  personaRepository,
};
```

- [ ] **Step 2: Correr toda la suite de server**

Run (en `server/`): `npm test`
Expected: PASS (ping, health, error-handler, password, auth-schemas, auth-service, auth-routes).

- [ ] **Step 3: Typecheck, lint y formato**

Run (en `server/`): `npm run typecheck && npm run lint && npm run format:check`
Expected: PASS sin errores ni cambios pendientes de formato.

- [ ] **Step 4: Verificación end-to-end manual (Review Focus)**

Run (raíz): `docker compose up -d db`; luego (en `server/`): `npm run db:migrate` y arrancar el server con `npm run dev`. Registrar un usuario con `POST /auth/sign-up` y verificar en `psql`:

```sql
SELECT r.nombre, ur.id_hospital
FROM usuario_rol ur JOIN rol r ON r.id = ur.id_rol
WHERE ur.id_usuario = :id;
SELECT id_persona FROM paciente WHERE id_persona = :personaId;
```

Expected: una fila `PACIENTE | NULL` y una fila en `paciente`. La respuesta HTTP sigue siendo `201` con `{ id, personaId, nombre, apellido, numeroDocumento, email }` (sin roles ni hash).

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/auth/auth.dependencies.ts
git commit -m "feat(server): wire role assignment dependencies"
```

---

## Notas de ejecución

- Tasks 1–3 requieren Postgres local para `db:migrate`. Tasks 4–7 son verificables sin base (typecheck + Vitest).
- Las migraciones `0002` y `0003` son custom (`db:generate --custom`); no generar cambios de esquema en esos archivos.
- Si en Task 1 el índice con `NULLS NOT DISTINCT` + `WHERE` no lo expresa Drizzle Kit, corregir el SQL a mano antes de aplicar (aún no aplicada).
