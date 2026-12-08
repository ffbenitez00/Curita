# Registro de usuario (sign-up) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar el alta de usuario (`Persona` + `Usuario` atómicos) vía `POST /auth/sign-up` con arquitectura layered en el server y un wizard de onboarding en `/auth/sign-up` en el client.

**Architecture:** El server se organiza en `routes → controllers → services → repositories`, con `schemas` (Zod), `middleware` (validación y errores) y `lib` (hashing, errores de dominio). El service orquesta la creación de ambas entidades dentro de una única transacción (`withTransaction`) para garantizar atomicidad. El client es una SPA de React con un wizard de 3 pasos que valida por paso y consume la API con TanStack Query.

**Tech Stack:** Node.js, Express 5, TypeScript (ESM, NodeNext), Drizzle ORM, PostgreSQL 17, Zod v4, argon2, Vitest + supertest + `@faker-js/faker`; React 19, Vite, HeroUI v3, TanStack Query, React Router, Storybook.

**Spec:** `docs/specs/001-sign-up.md`

## Global Constraints

- TypeScript `strict` en todos los paquetes.
- Server y native usan ESM con imports relativos terminados en `.js`.
- Code identifiers en inglés; copy de UI, docs y comentarios en español; nombres de tablas/columnas en español `snake_case`.
- No importar Express en `services` ni `repositories`.
- Prettier: single quotes, semicolons, trailing commas. Correr `npm run format` antes de terminar.
- Commits Conventional Commits; scope = paquete (`server`, `client`).
- Tests de server: Vitest + supertest, en `server/tests/**/*.test.ts`. Unit tests con repos fake y datos de `@faker-js/faker`; sin Postgres real.
- Contraseñas SIEMPRE con argon2id; nunca texto plano.
- No se modifica el esquema ni se crean migraciones (los campos obligatorios se validan en el flujo).
- Mensajes de error y de UI en español.
- Client usa el alias `@/*` → `src/*` y el proxy de Vite `/api` → `http://localhost:3000`.
- Client layered: `routes → pages → context/hooks → services → lib`; `components` (presentacional) y `types` (solo tipos) se consumen desde arriba. `components`/`pages` no llaman `fetch` directo; `services` es el único acceso HTTP.

## Review Focus

- **Duplicados concurrentes:** dos registros simultáneos con el mismo documento o email. La violación de unicidad de Postgres (`23505`) debe responder `409` con el código correcto, nunca `500`.
- **Email con mayúsculas/espacios:** `"  Ana@Example.com  "` debe normalizarse y detectarse como duplicado aunque ya exista `ana@example.com`.
- **Nombres con acentos y caracteres fuera de spec:** `"Ñandú"` y `"María José"` deben aceptarse (el requerimiento usa español); caracteres no permitidos (`"O'Brien"`, `"Ana2"`) deben rechazarse con `400`, nunca `500`.
- **Número de documento límite:** ceros a la izquierda o valores por fuera del rango seguro de JS/bigint no deben producir `500` ni truncarse silenciosamente.
- **Fechas y límites de contraseña:** fecha futura, fecha inexistente (`2023-02-30`) o contraseña de 7/129 caracteres deben rechazarse con `400` y detalle por campo.

---

### Task 1: Errores de dominio y middleware de errores

**Files:**
- Create: `server/src/lib/http-error.ts`
- Create: `server/src/middleware/error-handler.ts`
- Test: `server/tests/error-handler.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `type ErrorDetail = { field: string; message: string }`
  - `class AppError extends Error` con `status: number`, `code: string`, `details?: ErrorDetail[]`
  - `mapError(error: unknown): { status: number; body: { error: { code: string; message: string; details?: ErrorDetail[] } } }`
  - `const errorHandler: ErrorRequestHandler`

- [ ] **Step 1: Escribir el test que falla**

```typescript
// server/tests/error-handler.test.ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { AppError } from '../src/lib/http-error.js';
import { errorHandler } from '../src/middleware/error-handler.js';

function createTestApp(error: unknown) {
  const app = express();
  app.get('/boom', () => {
    throw error;
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  it('responde un AppError con su status, código y detalles', async () => {
    const response = await request(
      createTestApp(
        new AppError(400, 'VALIDATION_ERROR', 'Hay datos inválidos.', [
          { field: 'email', message: 'Correo inválido.' },
        ]),
      ),
    ).get('/boom');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Hay datos inválidos.',
        details: [{ field: 'email', message: 'Correo inválido.' }],
      },
    });
  });

  it('mapea la violación de documento a 409 DOCUMENT_ALREADY_REGISTERED', async () => {
    const error = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'persona_numero_documento_unique',
    });

    const response = await request(createTestApp(error)).get('/boom');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('DOCUMENT_ALREADY_REGISTERED');
    expect(response.body.error.message).toBe(
      'Los datos proporcionados ya se encuentran registrados.',
    );
  });

  it('mapea la violación de email a 409 EMAIL_ALREADY_REGISTERED', async () => {
    const error = Object.assign(new Error('duplicate'), {
      code: '23505',
      constraint: 'persona_email_lower_idx',
    });

    const response = await request(createTestApp(error)).get('/boom');

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
    expect(response.body.error.message).toBe(
      'El correo electrónico ya se encuentra registrado.',
    );
  });

  it('responde 500 genérico sin filtrar información sensible', async () => {
    const response = await request(
      createTestApp(new Error('password_hash=abc password=secreto')),
    ).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'No se pudo completar el registro.',
      },
    });
    expect(JSON.stringify(response.body)).not.toContain('secreto');
  });
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run: `npm test -- error-handler` (en `server/`)
Expected: FAIL — no existe `../src/lib/http-error.js`.

- [ ] **Step 3: Implementar `AppError`**

```typescript
// server/src/lib/http-error.ts
export type ErrorDetail = {
  field: string;
  message: string;
};

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ErrorDetail[];

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
```

- [ ] **Step 4: Implementar el middleware de errores**

```typescript
// server/src/middleware/error-handler.ts
import type { ErrorRequestHandler } from 'express';

import { AppError, type ErrorDetail } from '../lib/http-error.js';

type ErrorBody = {
  error: {
    code: string;
    message: string;
    details?: ErrorDetail[];
  };
};

type PgError = {
  code?: string;
  constraint?: string;
};

const UNIQUE_CONSTRAINTS: Record<string, { code: string; message: string }> = {
  persona_numero_documento_unique: {
    code: 'DOCUMENT_ALREADY_REGISTERED',
    message: 'Los datos proporcionados ya se encuentran registrados.',
  },
  persona_email_lower_idx: {
    code: 'EMAIL_ALREADY_REGISTERED',
    message: 'El correo electrónico ya se encuentra registrado.',
  },
};

export function mapError(error: unknown): { status: number; body: ErrorBody } {
  if (error instanceof AppError) {
    return {
      status: error.status,
      body: {
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      },
    };
  }

  const pgError = error as PgError | null;
  const mapped =
    pgError?.code === '23505' && pgError.constraint
      ? UNIQUE_CONSTRAINTS[pgError.constraint]
      : undefined;

  if (mapped) {
    return { status: 409, body: { error: mapped } };
  }

  return {
    status: 500,
    body: {
      error: {
        code: 'INTERNAL_ERROR',
        message: 'No se pudo completar el registro.',
      },
    },
  };
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const { status, body } = mapError(error);
  res.status(status).json(body);
};
```

- [ ] **Step 5: Correr el test y verificar que pasa**

Run: `npm test -- error-handler` (en `server/`)
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add server/src/lib/http-error.ts server/src/middleware/error-handler.ts server/tests/error-handler.test.ts
git commit -m "feat(server): add domain errors and error handler middleware"
```

---

### Task 2: Hashing de contraseñas con argon2id

**Files:**
- Modify: `server/package.json` (agregar dependencia `argon2`)
- Create: `server/src/lib/password.ts`
- Test: `server/tests/password.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `interface PasswordHasher { hash(password: string): Promise<string>; verify(password: string, hash: string): Promise<boolean> }`
  - `const argon2PasswordHasher: PasswordHasher`

- [ ] **Step 1: Instalar dependency**

Run (en `server/`): `npm install argon2`
Expected: `argon2` aparece en `dependencies` de `server/package.json`.

- [ ] **Step 2: Escribir el test que falla**

```typescript
// server/tests/password.test.ts
import { describe, expect, it } from 'vitest';

import { argon2PasswordHasher } from '../src/lib/password.js';

describe('argon2PasswordHasher', () => {
  it('genera un hash distinto del texto plano y lo verifica', async () => {
    const hash = await argon2PasswordHasher.hash('secreto123');

    expect(hash).not.toBe('secreto123');
    expect(hash).not.toContain('secreto123');
    expect(await argon2PasswordHasher.verify('secreto123', hash)).toBe(true);
    expect(await argon2PasswordHasher.verify('otra-clave', hash)).toBe(false);
  });
});
```

- [ ] **Step 3: Correr el test y verificar que falla**

Run: `npm test -- password` (en `server/`)
Expected: FAIL — no existe `../src/lib/password.js`.

- [ ] **Step 4: Implementar el hasher**

```typescript
// server/src/lib/password.ts
import argon2 from 'argon2';

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

export const argon2PasswordHasher: PasswordHasher = {
  hash: (password) => argon2.hash(password, { type: argon2.argon2id }),
  verify: (password, hash) => argon2.verify(hash, password),
};
```

- [ ] **Step 5: Correr el test y verificar que pasa**

Run: `npm test -- password` (en `server/`)
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add server/package.json server/package-lock.json server/src/lib/password.ts server/tests/password.test.ts
git commit -m "feat(server): hash passwords with argon2id"
```

---

### Task 3: Esquemas de validación del registro (Zod)

**Files:**
- Modify: `server/package.json` (agregar dependencia `zod`)
- Create: `server/src/modules/auth/auth.schemas.ts`
- Test: `server/tests/auth-schemas.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces:
  - `const signUpSchema` (Zod object)
  - `type SignUpInput = z.infer<typeof signUpSchema>` con campos `nombre`, `apellido`, `numeroDocumento: number`, `fechaNacimiento`, `sexo: 'Masculino' | 'Femenino' | 'Otro'`, `telefono`, `domicilio`, `email`, `password`, `passwordConfirmation`

- [ ] **Step 1: Instalar dependency**

Run (en `server/`): `npm install zod`
Expected: `zod` aparece en `dependencies` de `server/package.json`.

- [ ] **Step 2: Escribir el test que falla**

```typescript
// server/tests/auth-schemas.test.ts
import { describe, expect, it } from 'vitest';

import { signUpSchema } from '../src/modules/auth/auth.schemas.js';

const validInput = {
  nombre: 'Ana',
  apellido: 'Pérez',
  numeroDocumento: '30123456',
  fechaNacimiento: '1990-05-14',
  sexo: 'Femenino',
  telefono: '+54 11 5555 1234',
  domicilio: 'Av. Siempre Viva 742',
  email: 'Ana@Example.com',
  password: 'secreto123',
  passwordConfirmation: 'secreto123',
};

function mensajeDeError(input: unknown, field: string): string | undefined {
  const result = signUpSchema.safeParse(input);
  if (result.success) {
    return undefined;
  }
  return result.error.issues.find((issue) => issue.path.join('.') === field)
    ?.message;
}

describe('signUpSchema', () => {
  it('acepta datos válidos y normaliza el correo y el documento', () => {
    const result = signUpSchema.safeParse(validInput);

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('ana@example.com');
      expect(result.data.numeroDocumento).toBe(30123456);
    }
  });

  it('rechaza contraseñas que no coinciden', () => {
    expect(
      mensajeDeError(
        { ...validInput, passwordConfirmation: 'otra-clave' },
        'passwordConfirmation',
      ),
    ).toBe('Las contraseñas no coinciden.');
  });

  it('rechaza un correo inválido', () => {
    expect(
      mensajeDeError({ ...validInput, email: 'no-es-email' }, 'email'),
    ).toBe('Ingresá un correo válido.');
  });

  it('rechaza un documento con caracteres no numéricos', () => {
    expect(
      mensajeDeError({ ...validInput, numeroDocumento: '30A12' }, 'numeroDocumento'),
    ).toBe('El número de documento debe contener solo dígitos.');
  });

  it('rechaza un documento fuera del rango seguro', () => {
    expect(
      mensajeDeError(
        { ...validInput, numeroDocumento: '99999999999999999999' },
        'numeroDocumento',
      ),
    ).toBe('El número de documento no es válido.');
  });

  it('rechaza una fecha futura', () => {
    expect(
      mensajeDeError(
        { ...validInput, fechaNacimiento: '2999-01-01' },
        'fechaNacimiento',
      ),
    ).toBe('Ingresá una fecha válida (no puede ser futura).');
  });

  it('rechaza una fecha inexistente', () => {
    expect(
      mensajeDeError(
        { ...validInput, fechaNacimiento: '2023-02-30' },
        'fechaNacimiento',
      ),
    ).toBe('Ingresá una fecha válida (no puede ser futura).');
  });

  it('rechaza una contraseña corta', () => {
    expect(
      mensajeDeError(
        { ...validInput, password: '1234567', passwordConfirmation: '1234567' },
        'password',
      ),
    ).toBe('La contraseña debe tener al menos 8 caracteres.');
  });

  it('rechaza un nombre con números', () => {
    expect(mensajeDeError({ ...validInput, nombre: 'Ana2' }, 'nombre')).toBe(
      'El nombre solo puede contener letras y espacios.',
    );
  });

  it('acepta nombres con acentos y espacios', () => {
    const result = signUpSchema.safeParse({ ...validInput, nombre: 'María José' });
    expect(result.success).toBe(true);
  });

  it('rechaza un apellido con apóstrofe', () => {
    expect(mensajeDeError({ ...validInput, apellido: "O'Brien" }, 'apellido')).toBe(
      'El apellido solo puede contener letras y espacios.',
    );
  });

  it('normaliza mayúsculas y espacios del correo', () => {
    const result = signUpSchema.safeParse({
      ...validInput,
      email: '  Ana@Example.com  ',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe('ana@example.com');
    }
  });

  it('rechaza una contraseña demasiado larga', () => {
    const larga = 'a'.repeat(129);
    expect(
      mensajeDeError(
        { ...validInput, password: larga, passwordConfirmation: larga },
        'password',
      ),
    ).toBe('La contraseña no puede superar los 128 caracteres.');
  });
});
```

- [ ] **Step 3: Correr el test y verificar que falla**

Run: `npm test -- auth-schemas` (en `server/`)
Expected: FAIL — no existe `auth.schemas.js`.

- [ ] **Step 4: Implementar el esquema**

```typescript
// server/src/modules/auth/auth.schemas.ts
import { z } from 'zod';

const SOLO_LETRAS = /^[\p{L} ]+$/u;
const SOLO_DIGITOS = /^\d+$/;
const TELEFONO = /^[\d\s+()-]+$/;
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

function esFechaNacimientoValida(value: string): boolean {
  if (!FORMATO_FECHA.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  if (date.toISOString().slice(0, 10) !== value) {
    return false;
  }
  return date.getTime() <= Date.now();
}

export const signUpSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(1, { message: 'Ingresá tu nombre.' })
      .max(100, { message: 'Máximo 100 caracteres.' })
      .regex(SOLO_LETRAS, {
        message: 'El nombre solo puede contener letras y espacios.',
      }),
    apellido: z
      .string()
      .trim()
      .min(1, { message: 'Ingresá tu apellido.' })
      .max(100, { message: 'Máximo 100 caracteres.' })
      .regex(SOLO_LETRAS, {
        message: 'El apellido solo puede contener letras y espacios.',
      }),
    numeroDocumento: z
      .string()
      .trim()
      .regex(SOLO_DIGITOS, {
        message: 'El número de documento debe contener solo dígitos.',
      })
      .transform((value) => Number(value))
      .refine((value) => Number.isSafeInteger(value) && value > 0, {
        message: 'El número de documento no es válido.',
      }),
    fechaNacimiento: z
      .string()
      .trim()
      .refine(esFechaNacimientoValida, {
        message: 'Ingresá una fecha válida (no puede ser futura).',
      }),
    sexo: z.enum(['Masculino', 'Femenino', 'Otro'], {
      message: 'Seleccioná una opción.',
    }),
    telefono: z
      .string()
      .trim()
      .min(1, { message: 'Ingresá tu teléfono.' })
      .max(20, { message: 'Máximo 20 caracteres.' })
      .regex(TELEFONO, {
        message: 'El teléfono contiene caracteres inválidos.',
      }),
    domicilio: z
      .string()
      .trim()
      .min(1, { message: 'Ingresá tu domicilio.' })
      .max(255, { message: 'Máximo 255 caracteres.' }),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, { message: 'Ingresá tu correo electrónico.' })
      .max(255, { message: 'Máximo 255 caracteres.' })
      .pipe(z.email({ message: 'Ingresá un correo válido.' })),
    password: z
      .string()
      .min(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
      .max(128, {
        message: 'La contraseña no puede superar los 128 caracteres.',
      }),
    passwordConfirmation: z.string(),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    message: 'Las contraseñas no coinciden.',
    path: ['passwordConfirmation'],
  });

export type SignUpInput = z.infer<typeof signUpSchema>;
```

- [ ] **Step 5: Correr el test y verificar que pasa**

Run: `npm test -- auth-schemas` (en `server/`)
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add server/package.json server/package-lock.json server/src/modules/auth/auth.schemas.ts server/tests/auth-schemas.test.ts
git commit -m "feat(server): add sign-up validation schemas"
```

---

### Task 4: Repositorios y runner transaccional

**Files:**
- Modify: `server/src/db.ts`
- Create: `server/src/modules/persona/persona.repository.ts`
- Create: `server/src/modules/usuario/usuario.repository.ts`

**Interfaces:**
- Consumes: `db/schema/persona.ts`, `db/schema/usuario.ts`.
- Produces:
  - `type Executor = Parameters<Parameters<Db['transaction']>[0]>[0]`
  - `withTransaction<T>(fn: (tx: Executor) => Promise<T>): Promise<T>`
  - `interface PersonaRepository` con `buscarPorNumeroDocumento(numeroDocumento: number): Promise<{ id: string } | undefined>`, `buscarPorEmail(email: string): Promise<{ id: string } | undefined>`, `crear(input: CreatePersonaInput): Promise<PersonaCreada>`
  - `interface UsuarioRepository` con `crear(input: CreateUsuarioInput): Promise<UsuarioCreado>`
  - `createPersonaRepository(executor: Executor): PersonaRepository`
  - `createUsuarioRepository(executor: Executor): UsuarioRepository`

- [ ] **Step 1: Extender `db.ts` con el tipo y el helper transaccional**

```typescript
// server/src/db.ts
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { env } from './env.js';
import * as schema from './db/schema/index.js';

export const pool = new pg.Pool({ connectionString: env.databaseUrl });

export const db = drizzle(pool, { schema });

export type Db = typeof db;
export type Executor = Parameters<Parameters<Db['transaction']>[0]>[0];

export function withTransaction<T>(
  fn: (tx: Executor) => Promise<T>,
): Promise<T> {
  return db.transaction(fn);
}
```

- [ ] **Step 2: Crear el repositorio de persona**

```typescript
// server/src/modules/persona/persona.repository.ts
import { eq, sql } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { persona } from '../../db/schema/index.js';

export type CreatePersonaInput = {
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento: string;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string;
  email: string;
  domicilio: string;
};

export type PersonaCreada = {
  id: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento: string | null;
  sexo: 'Masculino' | 'Femenino' | 'Otro';
  telefono: string | null;
  email: string | null;
  domicilio: string | null;
};

export interface PersonaRepository {
  buscarPorNumeroDocumento(
    numeroDocumento: number,
  ): Promise<{ id: string } | undefined>;
  buscarPorEmail(email: string): Promise<{ id: string } | undefined>;
  crear(input: CreatePersonaInput): Promise<PersonaCreada>;
}

export function createPersonaRepository(executor: Executor): PersonaRepository {
  return {
    async buscarPorNumeroDocumento(numeroDocumento) {
      const [row] = await executor
        .select({ id: persona.id })
        .from(persona)
        .where(eq(persona.numeroDocumento, numeroDocumento))
        .limit(1);
      return row;
    },

    async buscarPorEmail(email) {
      const [row] = await executor
        .select({ id: persona.id })
        .from(persona)
        .where(sql`lower(${persona.email}) = ${email.toLowerCase()}`)
        .limit(1);
      return row;
    },

    async crear(input) {
      const [row] = await executor.insert(persona).values(input).returning();
      return row;
    },
  };
}
```

- [ ] **Step 3: Crear el repositorio de usuario**

```typescript
// server/src/modules/usuario/usuario.repository.ts
import type { Executor } from '../../db.js';
import { usuario } from '../../db/schema/index.js';

export type CreateUsuarioInput = {
  personaId: string;
  passwordHash: string;
};

export type UsuarioCreado = {
  id: string;
  personaId: string;
};

export interface UsuarioRepository {
  crear(input: CreateUsuarioInput): Promise<UsuarioCreado>;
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
  };
}
```

- [ ] **Step 4: Verificar tipos**

Run (en `server/`): `npm run typecheck`
Expected: PASS sin errores.

- [ ] **Step 5: Commit**

```bash
git add server/src/db.ts server/src/modules/persona/persona.repository.ts server/src/modules/usuario/usuario.repository.ts
git commit -m "feat(server): add persona/usuario repositories and transaction helper"
```

---

### Task 5: Servicio de registro (atómico)

**Files:**
- Create: `server/src/modules/auth/auth.service.ts`
- Test: `server/tests/auth-service.test.ts`

**Interfaces:**
- Consumes: `AppError`, `PasswordHasher`, `PersonaRepository`, `UsuarioRepository`, `SignUpInput`.
- Produces:
  - `type RepositoryContext = { persona: PersonaRepository; usuario: UsuarioRepository }`
  - `type TransactionRunner = <T>(fn: (repos: RepositoryContext) => Promise<T>) => Promise<T>`
  - `type AuthDependencies = { transaction: TransactionRunner; hasher: PasswordHasher }`
  - `type SignUpResult = { id: string; personaId: string; nombre: string; apellido: string; numeroDocumento: number; email: string }`
  - `interface AuthService { signUp(input: SignUpInput): Promise<SignUpResult> }`
  - `createAuthService(deps: AuthDependencies): AuthService`

- [ ] **Step 1: Escribir el test que falla**

```typescript
// server/tests/auth-service.test.ts
import { describe, expect, it, vi } from 'vitest';

import {
  createAuthService,
  type AuthDependencies,
  type RepositoryContext,
} from '../src/modules/auth/auth.service.js';
import type { PersonaCreada, PersonaRepository } from '../src/modules/persona/persona.repository.js';
import type { UsuarioRepository } from '../src/modules/usuario/usuario.repository.js';

const input = {
  nombre: 'Ana',
  apellido: 'Pérez',
  numeroDocumento: 30123456,
  fechaNacimiento: '1990-05-14',
  sexo: 'Femenino' as const,
  telefono: '+54 11 5555 1234',
  domicilio: 'Av. Siempre Viva 742',
  email: 'ana@example.com',
  password: 'secreto123',
  passwordConfirmation: 'secreto123',
};

function buildDeps(overrides?: {
  persona?: Partial<PersonaRepository>;
  usuario?: Partial<UsuarioRepository>;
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
    ...overrides?.usuario,
  };
  const repos: RepositoryContext = { persona, usuario };
  const transaction = <T,>(
    fn: (repos: RepositoryContext) => Promise<T>,
  ): Promise<T> => fn(repos);
  const hasher = {
    hash: vi.fn().mockResolvedValue('hash-seguro'),
    verify: vi.fn().mockResolvedValue(true),
  };
  const deps: AuthDependencies = { transaction, hasher };
  const service = createAuthService(deps);
  return { service, persona, usuario, hasher };
}

describe('authService.signUp', () => {
  it('crea persona y usuario y devuelve los datos públicos', async () => {
    const { service, persona, usuario } = buildDeps();

    const result = await service.signUp(input);

    expect(persona.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Ana',
        numeroDocumento: 30123456,
        email: 'ana@example.com',
      }),
    );
    expect(usuario.crear).toHaveBeenCalledWith({
      personaId: 'persona-1',
      passwordHash: 'hash-seguro',
    });
    expect(result).toEqual({
      id: 'usuario-1',
      personaId: 'persona-1',
      nombre: 'Ana',
      apellido: 'Pérez',
      numeroDocumento: 30123456,
      email: 'ana@example.com',
    });
    expect(JSON.stringify(result)).not.toContain('secreto123');
  });

  it('guarda el hash y no la contraseña en texto plano', async () => {
    const { service, usuario, hasher } = buildDeps();

    await service.signUp(input);

    expect(hasher.hash).toHaveBeenCalledWith('secreto123');
    expect(usuario.crear).toHaveBeenCalledWith(
      expect.objectContaining({ passwordHash: 'hash-seguro' }),
    );
  });

  it('rechaza un documento ya registrado sin crear nada', async () => {
    const { service, usuario } = buildDeps({
      persona: {
        buscarPorNumeroDocumento: vi.fn().mockResolvedValue({ id: 'existente' }),
      },
    });

    await expect(service.signUp(input)).rejects.toMatchObject({
      status: 409,
      code: 'DOCUMENT_ALREADY_REGISTERED',
    });
    expect(usuario.crear).not.toHaveBeenCalled();
  });

  it('rechaza un correo ya registrado sin crear nada', async () => {
    const { service, usuario } = buildDeps({
      persona: {
        buscarPorEmail: vi.fn().mockResolvedValue({ id: 'existente' }),
      },
    });

    await expect(service.signUp(input)).rejects.toMatchObject({
      status: 409,
      code: 'EMAIL_ALREADY_REGISTERED',
    });
    expect(usuario.crear).not.toHaveBeenCalled();
  });

  it('propaga el error si falla la creación del usuario (sin resultado parcial)', async () => {
    const { service } = buildDeps({
      usuario: {
        crear: vi.fn().mockRejectedValue(new Error('falló la base')),
      },
    });

    await expect(service.signUp(input)).rejects.toThrow('falló la base');
  });
});
```

- [ ] **Step 2: Correr el test y verificar que falla**

Run: `npm test -- auth-service` (en `server/`)
Expected: FAIL — no existe `auth.service.js`.

- [ ] **Step 3: Implementar el service**

```typescript
// server/src/modules/auth/auth.service.ts
import { AppError } from '../../lib/http-error.js';
import type { PasswordHasher } from '../../lib/password.js';
import type { PersonaRepository } from '../persona/persona.repository.js';
import type { UsuarioRepository } from '../usuario/usuario.repository.js';
import type { SignUpInput } from './auth.schemas.js';

export type RepositoryContext = {
  persona: PersonaRepository;
  usuario: UsuarioRepository;
};

export type TransactionRunner = <T>(
  fn: (repos: RepositoryContext) => Promise<T>,
) => Promise<T>;

export type AuthDependencies = {
  transaction: TransactionRunner;
  hasher: PasswordHasher;
};

export type SignUpResult = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  email: string;
};

export interface AuthService {
  signUp(input: SignUpInput): Promise<SignUpResult>;
}

export function createAuthService({
  transaction,
  hasher,
}: AuthDependencies): AuthService {
  return {
    async signUp(input) {
      const passwordHash = await hasher.hash(input.password);

      return transaction(async ({ persona, usuario }) => {
        const existentePorDocumento = await persona.buscarPorNumeroDocumento(
          input.numeroDocumento,
        );
        if (existentePorDocumento) {
          throw new AppError(
            409,
            'DOCUMENT_ALREADY_REGISTERED',
            'Los datos proporcionados ya se encuentran registrados.',
          );
        }

        const existentePorEmail = await persona.buscarPorEmail(input.email);
        if (existentePorEmail) {
          throw new AppError(
            409,
            'EMAIL_ALREADY_REGISTERED',
            'El correo electrónico ya se encuentra registrado.',
          );
        }

        const personaCreada = await persona.crear({
          nombre: input.nombre,
          apellido: input.apellido,
          numeroDocumento: input.numeroDocumento,
          fechaNacimiento: input.fechaNacimiento,
          sexo: input.sexo,
          telefono: input.telefono,
          email: input.email,
          domicilio: input.domicilio,
        });

        const usuarioCreado = await usuario.crear({
          personaId: personaCreada.id,
          passwordHash,
        });

        return {
          id: usuarioCreado.id,
          personaId: personaCreada.id,
          nombre: input.nombre,
          apellido: input.apellido,
          numeroDocumento: input.numeroDocumento,
          email: input.email,
        };
      });
    },
  };
}
```

- [ ] **Step 4: Correr el test y verificar que pasa**

Run: `npm test -- auth-service` (en `server/`)
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add server/src/modules/auth/auth.service.ts server/tests/auth-service.test.ts
git commit -m "feat(server): add atomic sign-up service"
```

---

### Task 6: Middleware de validación, controller, routes y `createApp`

**Files:**
- Create: `server/src/middleware/validate.ts`
- Create: `server/src/modules/auth/auth.controller.ts`
- Create: `server/src/modules/auth/auth.routes.ts`
- Create: `server/src/modules/auth/auth.dependencies.ts`
- Modify: `server/src/app.ts`
- Modify: `server/package.json` (dev dependency `@faker-js/faker`)
- Test: `server/tests/auth-routes.test.ts`

**Interfaces:**
- Consumes: `signUpSchema`, `AuthService`, `AppError`, `argon2PasswordHasher`, `withTransaction`, `createPersonaRepository`, `createUsuarioRepository`.
- Produces:
  - `validateBody(schema: ZodType): RequestHandler` (guarda los datos saneados en `res.locals.body`)
  - `createAuthController(service: AuthService): { signUp(req, res): Promise<void> }`
  - `createAuthRouter(service: AuthService): Router`
  - `authDependencies: AuthDependencies`
  - `createApp(deps?: { authService?: AuthService }): Express`

- [ ] **Step 1: Instalar faker**

Run (en `server/`): `npm install -D @faker-js/faker`
Expected: `@faker-js/faker` aparece en `devDependencies`.

- [ ] **Step 2: Escribir el test que falla**

```typescript
// server/tests/auth-routes.test.ts
import { faker } from '@faker-js/faker';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import { AppError } from '../src/lib/http-error.js';
import type { AuthService } from '../src/modules/auth/auth.service.js';

function buildPayload() {
  return {
    nombre: faker.person.firstName(),
    apellido: faker.person.lastName(),
    numeroDocumento: faker.string.numeric(8),
    fechaNacimiento: '1990-05-14',
    sexo: 'Femenino',
    telefono: '+54 11 5555 1234',
    domicilio: faker.location.streetAddress(),
    email: faker.internet.email().toLowerCase(),
    password: 'secreto123',
    passwordConfirmation: 'secreto123',
  };
}

describe('POST /auth/sign-up', () => {
  it('responde 201 con los datos públicos', async () => {
    const signUp = vi.fn().mockResolvedValue({
      id: 'usuario-1',
      personaId: 'persona-1',
      nombre: 'Ana',
      apellido: 'Pérez',
      numeroDocumento: 30123456,
      email: 'ana@example.com',
    });
    const app = createApp({ authService: { signUp } });

    const response = await request(app).post('/auth/sign-up').send(buildPayload());

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      id: 'usuario-1',
      personaId: 'persona-1',
      nombre: 'Ana',
      apellido: 'Pérez',
      numeroDocumento: 30123456,
      email: 'ana@example.com',
    });
    expect(JSON.stringify(response.body)).not.toContain('password');
    expect(signUp).toHaveBeenCalledOnce();
  });

  it('responde 400 con el detalle por campo cuando el body es inválido', async () => {
    const app = createApp({ authService: { signUp: vi.fn() } });

    const response = await request(app)
      .post('/auth/sign-up')
      .send({ ...buildPayload(), email: 'no-es-email', passwordConfirmation: 'distinta' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    const fields = response.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['email', 'passwordConfirmation']));
  });

  it('propaga el 409 del service', async () => {
    const signUp = vi.fn().mockRejectedValue(
      new AppError(
        409,
        'EMAIL_ALREADY_REGISTERED',
        'El correo electrónico ya se encuentra registrado.',
      ),
    );
    const app = createApp({ authService: { signUp } });

    const response = await request(app).post('/auth/sign-up').send(buildPayload());

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('EMAIL_ALREADY_REGISTERED');
  });
});
```

- [ ] **Step 3: Correr el test y verificar que falla**

Run: `npm test -- auth-routes` (en `server/`)
Expected: FAIL — `createApp` no existe o `/auth/sign-up` no está montado.

- [ ] **Step 4: Implementar el middleware de validación**

```typescript
// server/src/middleware/validate.ts
import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

import { AppError } from '../lib/http-error.js';

export function validateBody(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || 'body',
        message: issue.message,
      }));
      next(
        new AppError(
          400,
          'VALIDATION_ERROR',
          'Hay datos inválidos en el formulario.',
          details,
        ),
      );
      return;
    }

    res.locals.body = result.data;
    next();
  };
}
```

- [ ] **Step 5: Implementar el controller**

```typescript
// server/src/modules/auth/auth.controller.ts
import type { Request, Response } from 'express';

import type { SignUpInput } from './auth.schemas.js';
import type { AuthService } from './auth.service.js';

export function createAuthController(service: AuthService) {
  return {
    async signUp(_req: Request, res: Response): Promise<void> {
      const input = res.locals.body as SignUpInput;
      const result = await service.signUp(input);
      res.status(201).json(result);
    },
  };
}
```

- [ ] **Step 6: Implementar las routes**

```typescript
// server/src/modules/auth/auth.routes.ts
import { Router } from 'express';

import { validateBody } from '../../middleware/validate.js';
import { createAuthController } from './auth.controller.js';
import { signUpSchema } from './auth.schemas.js';
import type { AuthService } from './auth.service.js';

export function createAuthRouter(service: AuthService): Router {
  const controller = createAuthController(service);
  const router = Router();

  router.post('/sign-up', validateBody(signUpSchema), controller.signUp);

  return router;
}
```

- [ ] **Step 7: Definir las dependencias de producción**

```typescript
// server/src/modules/auth/auth.dependencies.ts
import { withTransaction } from '../../db.js';
import { argon2PasswordHasher } from '../../lib/password.js';
import { createPersonaRepository } from '../persona/persona.repository.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import type {
  AuthDependencies,
  TransactionRunner,
} from './auth.service.js';

const transaction: TransactionRunner = (fn) =>
  withTransaction((tx) =>
    fn({
      persona: createPersonaRepository(tx),
      usuario: createUsuarioRepository(tx),
    }),
  );

export const authDependencies: AuthDependencies = {
  transaction,
  hasher: argon2PasswordHasher,
};
```

- [ ] **Step 8: Refactorizar `app.ts` para permitir inyección**

```typescript
// server/src/app.ts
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
```

- [ ] **Step 9: Correr el test y verificar que pasa**

Run: `npm test -- auth-routes` (en `server/`)
Expected: PASS.

- [ ] **Step 10: Commit**

```bash
git add server/package.json server/package-lock.json server/src/app.ts server/src/middleware/validate.ts server/src/modules/auth/auth.controller.ts server/src/modules/auth/auth.routes.ts server/src/modules/auth/auth.dependencies.ts server/tests/auth-routes.test.ts
git commit -m "feat(server): expose POST /auth/sign-up route"
```

---

### Task 7: Ajustar mocks y verificar la suite de server

**Files:**
- Modify: `server/tests/health.test.ts`

**Interfaces:**
- Consumes: nada nuevo.
- Produces: nada nuevo (mantiene la suite verde).

- [ ] **Step 1: Actualizar el mock de `db.js` en el test de health**

El módulo `server/src/db.ts` ahora exporta `withTransaction` además de `pool`. El mock debe conservar los named exports que importa la cadena de `app.ts`.

```typescript
// server/tests/health.test.ts (reemplazar las líneas 6-8)
const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock('../src/db.js', () => ({
  pool: { query },
  db: {},
  withTransaction: vi.fn(),
}));
```

- [ ] **Step 2: Correr toda la suite de server**

Run (en `server/`): `npm test`
Expected: PASS (todos los tests, incluidos `ping`, `health`, `error-handler`, `password`, `auth-schemas`, `auth-service`, `auth-routes`).

- [ ] **Step 3: Typecheck y lint**

Run (en `server/`): `npm run typecheck && npm run lint`
Expected: PASS sin errores.

- [ ] **Step 4: Commit**

```bash
git add server/tests/health.test.ts
git commit -m "test(server): keep health mock in sync with db exports"
```

---

### Task 8: Tipos, primitiva HTTP y servicio de registro (client)

**Files:**
- Create: `client/src/types/api.ts`
- Create: `client/src/types/auth.ts`
- Create: `client/src/lib/http.ts`
- Create: `client/src/services/auth.service.ts`

**Interfaces:**
- Consumes: proxy de Vite `/api`.
- Produces:
  - `types/api.ts`: `type ApiErrorDetail = { field: string; message: string }`, `type ApiErrorBody`
  - `types/auth.ts`: `type Sexo`, `type SignUpRequest`, `type SignUpResponse`, `type PersonalData`, `type AccessData`, `type FieldErrors<T>`
  - `lib/http.ts`: `class ApiError extends Error` con `status`, `code`, `details`; `apiFetch<T>(path: string, init?: RequestInit): Promise<T>`
  - `services/auth.service.ts`: `signUp(payload: SignUpRequest): Promise<SignUpResponse>`

- [ ] **Step 1: Crear los tipos de API**

```typescript
// client/src/types/api.ts
export type ApiErrorDetail = {
  field: string;
  message: string;
};

export type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: ApiErrorDetail[];
  };
};
```

- [ ] **Step 2: Crear los tipos de auth**

```typescript
// client/src/types/auth.ts
export type Sexo = 'Masculino' | 'Femenino' | 'Otro';

export type SignUpRequest = {
  nombre: string;
  apellido: string;
  numeroDocumento: string;
  fechaNacimiento: string;
  sexo: Sexo;
  telefono: string;
  domicilio: string;
  email: string;
  password: string;
  passwordConfirmation: string;
};

export type SignUpResponse = {
  id: string;
  personaId: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  email: string;
};

export type PersonalData = {
  nombre: string;
  apellido: string;
  numeroDocumento: string;
  fechaNacimiento: string;
  sexo: Sexo | '';
  telefono: string;
  domicilio: string;
};

export type AccessData = {
  email: string;
  password: string;
  passwordConfirmation: string;
};

export type FieldErrors<T> = Partial<Record<keyof T, string>>;
```

- [ ] **Step 3: Crear la primitiva HTTP**

```typescript
// client/src/lib/http.ts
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
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });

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

- [ ] **Step 4: Crear el servicio de registro**

```typescript
// client/src/services/auth.service.ts
import { apiFetch } from '@/lib/http';
import type { SignUpRequest, SignUpResponse } from '@/types/auth';

export function signUp(payload: SignUpRequest): Promise<SignUpResponse> {
  return apiFetch<SignUpResponse>('/auth/sign-up', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
```

- [ ] **Step 5: Verificar tipos y lint**

Run (en `client/`): `npm run lint`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add client/src/types client/src/lib/http.ts client/src/services
git commit -m "feat(client): add auth types, http primitive and sign-up service"
```

---

### Task 9: Validación por paso (client)

**Files:**
- Create: `client/src/lib/validation/signUp.ts`

**Interfaces:**
- Consumes: `Sexo` de `@/types/auth`.
- Produces:
  - `validatePersonalData(values: PersonalData): FieldErrors<PersonalData>`
  - `validateAccessData(values: AccessData): FieldErrors<AccessData>`

- [ ] **Step 1: Implementar el módulo de validación**

```typescript
// client/src/lib/validation/signUp.ts
import type { AccessData, FieldErrors, PersonalData } from '@/types/auth';

const SOLO_LETRAS = /^[\p{L} ]+$/u;
const SOLO_DIGITOS = /^\d+$/;
const TELEFONO = /^[\d\s+()-]+$/;
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function esFechaNacimientoValida(value: string): boolean {
  if (!FORMATO_FECHA.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  if (date.toISOString().slice(0, 10) !== value) {
    return false;
  }
  return date.getTime() <= Date.now();
}

export function validatePersonalData(
  values: PersonalData,
): FieldErrors<PersonalData> {
  const errors: FieldErrors<PersonalData> = {};

  if (!values.nombre.trim()) {
    errors.nombre = 'Ingresá tu nombre.';
  } else if (values.nombre.trim().length > 100) {
    errors.nombre = 'Máximo 100 caracteres.';
  } else if (!SOLO_LETRAS.test(values.nombre.trim())) {
    errors.nombre = 'El nombre solo puede contener letras y espacios.';
  }

  if (!values.apellido.trim()) {
    errors.apellido = 'Ingresá tu apellido.';
  } else if (values.apellido.trim().length > 100) {
    errors.apellido = 'Máximo 100 caracteres.';
  } else if (!SOLO_LETRAS.test(values.apellido.trim())) {
    errors.apellido = 'El apellido solo puede contener letras y espacios.';
  }

  if (!SOLO_DIGITOS.test(values.numeroDocumento.trim())) {
    errors.numeroDocumento =
      'El número de documento debe contener solo dígitos.';
  } else if (!Number.isSafeInteger(Number(values.numeroDocumento))) {
    errors.numeroDocumento = 'El número de documento no es válido.';
  }

  if (!values.fechaNacimiento.trim()) {
    errors.fechaNacimiento = 'Ingresá tu fecha de nacimiento.';
  } else if (!esFechaNacimientoValida(values.fechaNacimiento.trim())) {
    errors.fechaNacimiento =
      'Ingresá una fecha válida (no puede ser futura).';
  }

  if (!values.sexo) {
    errors.sexo = 'Seleccioná una opción.';
  }

  if (!values.telefono.trim()) {
    errors.telefono = 'Ingresá tu teléfono.';
  } else if (values.telefono.trim().length > 20) {
    errors.telefono = 'Máximo 20 caracteres.';
  } else if (!TELEFONO.test(values.telefono.trim())) {
    errors.telefono = 'El teléfono contiene caracteres inválidos.';
  }

  if (!values.domicilio.trim()) {
    errors.domicilio = 'Ingresá tu domicilio.';
  } else if (values.domicilio.trim().length > 255) {
    errors.domicilio = 'Máximo 255 caracteres.';
  }

  return errors;
}

export function validateAccessData(
  values: AccessData,
): FieldErrors<AccessData> {
  const errors: FieldErrors<AccessData> = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = 'Ingresá tu correo electrónico.';
  } else if (email.length > 255) {
    errors.email = 'Máximo 255 caracteres.';
  } else if (!FORMATO_EMAIL.test(email)) {
    errors.email = 'Ingresá un correo válido.';
  }

  if (values.password.length < 8) {
    errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  } else if (values.password.length > 128) {
    errors.password = 'La contraseña no puede superar los 128 caracteres.';
  }

  if (values.passwordConfirmation !== values.password) {
    errors.passwordConfirmation = 'Las contraseñas no coinciden.';
  }

  return errors;
}
```

- [ ] **Step 2: Verificar tipos y lint**

Run (en `client/`): `npm run lint`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add client/src/lib/validation
git commit -m "feat(client): add sign-up step validation"
```

---

### Task 10: Hook y contexto del wizard (client)

**Files:**
- Create: `client/src/hooks/useSignUp.ts`
- Create: `client/src/context/SignUpContext.tsx`

**Interfaces:**
- Consumes: `signUp`, `ApiError`, `validatePersonalData`, `validateAccessData`, tipos de `@/types/auth`.
- Produces:
  - `useSignUp(): UseMutationResult<SignUpResponse, Error, SignUpRequest>`
  - `SignUpProvider({ children }: { children: ReactNode })`
  - `useSignUpContext(): SignUpContextValue` con `step`, `personal`, `access`, `personalErrors`, `accessErrors`, `serverError`, `isSubmitting`, `setPersonalField`, `setAccessField`, `goNext`, `goBack`, `confirm`

- [ ] **Step 1: Crear el hook de mutación**

```typescript
// client/src/hooks/useSignUp.ts
import { useMutation } from '@tanstack/react-query';

import { signUp } from '@/services/auth.service';
import type { SignUpRequest, SignUpResponse } from '@/types/auth';

export function useSignUp() {
  return useMutation<SignUpResponse, Error, SignUpRequest>({
    mutationFn: signUp,
  });
}
```

- [ ] **Step 2: Crear el contexto del wizard**

```tsx
// client/src/context/SignUpContext.tsx
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { useSignUp } from '@/hooks/useSignUp';
import { ApiError } from '@/lib/http';
import {
  validateAccessData,
  validatePersonalData,
} from '@/lib/validation/signUp';
import type {
  AccessData,
  FieldErrors,
  PersonalData,
  Sexo,
  SignUpRequest,
} from '@/types/auth';

const SUCCESS_STEP = 3;

type SignUpContextValue = {
  step: number;
  personal: PersonalData;
  access: AccessData;
  personalErrors: FieldErrors<PersonalData>;
  accessErrors: FieldErrors<AccessData>;
  serverError: string | null;
  isSubmitting: boolean;
  setPersonalField: (field: keyof PersonalData, value: string) => void;
  setAccessField: (field: keyof AccessData, value: string) => void;
  goNext: () => void;
  goBack: () => void;
  confirm: () => void;
};

const SignUpContext = createContext<SignUpContextValue | null>(null);

const EMPTY_PERSONAL: PersonalData = {
  nombre: '',
  apellido: '',
  numeroDocumento: '',
  fechaNacimiento: '',
  sexo: '',
  telefono: '',
  domicilio: '',
};

const EMPTY_ACCESS: AccessData = {
  email: '',
  password: '',
  passwordConfirmation: '',
};

const PERSONAL_FIELDS = new Set<keyof PersonalData>([
  'nombre',
  'apellido',
  'numeroDocumento',
  'fechaNacimiento',
  'sexo',
  'telefono',
  'domicilio',
]);

export function SignUpProvider({ children }: { children: ReactNode }) {
  const [step, setStep] = useState(0);
  const [personal, setPersonal] = useState<PersonalData>(EMPTY_PERSONAL);
  const [access, setAccess] = useState<AccessData>(EMPTY_ACCESS);
  const [personalErrors, setPersonalErrors] = useState<
    FieldErrors<PersonalData>
  >({});
  const [accessErrors, setAccessErrors] = useState<FieldErrors<AccessData>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const mutation = useSignUp();

  const setPersonalField = useCallback(
    (field: keyof PersonalData, value: string) => {
      setPersonal((previous) => ({ ...previous, [field]: value }));
    },
    [],
  );

  const setAccessField = useCallback(
    (field: keyof AccessData, value: string) => {
      setAccess((previous) => ({ ...previous, [field]: value }));
    },
    [],
  );

  const goNext = useCallback(() => {
    if (step === 0) {
      const errors = validatePersonalData(personal);
      setPersonalErrors(errors);
      if (Object.keys(errors).length === 0) {
        setStep(1);
      }
      return;
    }

    if (step === 1) {
      const errors = validateAccessData(access);
      setAccessErrors(errors);
      if (Object.keys(errors).length === 0) {
        setStep(2);
      }
    }
  }, [step, personal, access]);

  const goBack = useCallback(() => {
    setStep((current) => Math.max(0, current - 1));
  }, []);

  const confirm = useCallback(() => {
    setServerError(null);
    const payload: SignUpRequest = {
      ...personal,
      sexo: personal.sexo as Sexo,
      ...access,
    };

    mutation.mutate(payload, {
      onSuccess: () => setStep(SUCCESS_STEP),
      onError: (error) => {
        if (!(error instanceof ApiError)) {
          setServerError('No se pudo completar el registro.');
          return;
        }

        setServerError(error.message);
        const nextPersonal: FieldErrors<PersonalData> = {};
        const nextAccess: FieldErrors<AccessData> = {};

        for (const detail of error.details) {
          const field = detail.field as keyof PersonalData;
          if (PERSONAL_FIELDS.has(field)) {
            nextPersonal[field] = detail.message;
          } else {
            nextAccess[detail.field as keyof AccessData] = detail.message;
          }
        }

        if (Object.keys(nextPersonal).length > 0) {
          setPersonalErrors(nextPersonal);
          setStep(0);
        } else if (Object.keys(nextAccess).length > 0) {
          setAccessErrors(nextAccess);
          setStep(1);
        }
      },
    });
  }, [personal, access, mutation]);

  const value = useMemo<SignUpContextValue>(
    () => ({
      step,
      personal,
      access,
      personalErrors,
      accessErrors,
      serverError,
      isSubmitting: mutation.isPending,
      setPersonalField,
      setAccessField,
      goNext,
      goBack,
      confirm,
    }),
    [
      step,
      personal,
      access,
      personalErrors,
      accessErrors,
      serverError,
      mutation.isPending,
      setPersonalField,
      setAccessField,
      goNext,
      goBack,
      confirm,
    ],
  );

  return (
    <SignUpContext.Provider value={value}>{children}</SignUpContext.Provider>
  );
}

export function useSignUpContext(): SignUpContextValue {
  const context = useContext(SignUpContext);
  if (!context) {
    throw new Error('useSignUpContext debe usarse dentro de SignUpProvider.');
  }
  return context;
}
```

- [ ] **Step 3: Verificar tipos y lint**

Run (en `client/`): `npm run lint`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add client/src/hooks client/src/context
git commit -m "feat(client): add sign-up mutation hook and wizard context"
```

---

### Task 11: Componentes, páginas, rutas y accesos (client)

**Files:**
- Create: `client/src/components/auth/PersonalDataStep.tsx`
- Create: `client/src/components/auth/AccessDataStep.tsx`
- Create: `client/src/components/auth/ConfirmationStep.tsx`
- Create: `client/src/pages/auth/SignUp.tsx`
- Create: `client/src/pages/auth/SignIn.tsx`
- Create: `client/src/routes/AppRoutes.tsx`
- Modify: `client/src/App.tsx`
- Modify: `client/src/pages/Home.tsx`

**Interfaces:**
- Consumes: `useSignUpContext`, `PersonalData`/`AccessData`/`FieldErrors`, tipos de `@/types/auth`.
- Produces: páginas `SignUp` y `SignIn`, componente `AppRoutes`, rutas `/auth/sign-up` y `/auth/sign-in`, acceso desde Home.

- [ ] **Step 1: Crear el paso de datos personales**

```tsx
// client/src/components/auth/PersonalDataStep.tsx
import {
  Description,
  Input,
  Label,
  Radio,
  RadioGroup,
  TextField,
} from '@heroui/react';

import type { FieldErrors, PersonalData, Sexo } from '@/types/auth';

const SEXOS: Sexo[] = ['Masculino', 'Femenino', 'Otro'];

type Props = {
  values: PersonalData;
  errors: FieldErrors<PersonalData>;
  onChange: (field: keyof PersonalData, value: string) => void;
};

function ErrorText({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-danger text-sm">
      {message}
    </p>
  );
}

export function PersonalDataStep({ values, errors, onChange }: Props) {
  return (
    <div className="space-y-4">
      <TextField isRequired isInvalid={Boolean(errors.nombre)}>
        <Label>Nombre</Label>
        <Input
          value={values.nombre}
          placeholder="Tu nombre"
          onChange={(event) => onChange('nombre', event.target.value)}
        />
        <ErrorText message={errors.nombre} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.apellido)}>
        <Label>Apellido</Label>
        <Input
          value={values.apellido}
          placeholder="Tu apellido"
          onChange={(event) => onChange('apellido', event.target.value)}
        />
        <ErrorText message={errors.apellido} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.numeroDocumento)}>
        <Label>Número de documento</Label>
        <Input
          inputMode="numeric"
          value={values.numeroDocumento}
          placeholder="30123456"
          onChange={(event) => onChange('numeroDocumento', event.target.value)}
        />
        <Description>Sin puntos ni espacios.</Description>
        <ErrorText message={errors.numeroDocumento} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.fechaNacimiento)}>
        <Label>Fecha de nacimiento</Label>
        <Input
          type="date"
          value={values.fechaNacimiento}
          onChange={(event) => onChange('fechaNacimiento', event.target.value)}
        />
        <ErrorText message={errors.fechaNacimiento} />
      </TextField>

      <RadioGroup
        isRequired
        isInvalid={Boolean(errors.sexo)}
        value={values.sexo}
        className="flex flex-col gap-2"
        onChange={(value) => onChange('sexo', String(value))}
      >
        <Label>Sexo</Label>
        <div className="flex gap-4">
          {SEXOS.map((sexo) => (
            <Radio key={sexo} value={sexo}>
              <Radio.Control>
                <Radio.Indicator />
              </Radio.Control>
              <Radio.Content>{sexo}</Radio.Content>
            </Radio>
          ))}
        </div>
        <ErrorText message={errors.sexo} />
      </RadioGroup>

      <TextField isRequired isInvalid={Boolean(errors.telefono)}>
        <Label>Teléfono</Label>
        <Input
          value={values.telefono}
          placeholder="+54 11 5555 1234"
          onChange={(event) => onChange('telefono', event.target.value)}
        />
        <ErrorText message={errors.telefono} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.domicilio)}>
        <Label>Domicilio</Label>
        <Input
          value={values.domicilio}
          placeholder="Av. Siempre Viva 742"
          onChange={(event) => onChange('domicilio', event.target.value)}
        />
        <ErrorText message={errors.domicilio} />
      </TextField>
    </div>
  );
}
```

- [ ] **Step 2: Crear el paso de datos de acceso**

```tsx
// client/src/components/auth/AccessDataStep.tsx
import { Description, Input, Label, TextField } from '@heroui/react';

import type { AccessData, FieldErrors } from '@/types/auth';

type Props = {
  values: AccessData;
  errors: FieldErrors<AccessData>;
  onChange: (field: keyof AccessData, value: string) => void;
};

function ErrorText({ message }: { message?: string }) {
  if (!message) {
    return null;
  }
  return (
    <p role="alert" className="text-danger text-sm">
      {message}
    </p>
  );
}

export function AccessDataStep({ values, errors, onChange }: Props) {
  return (
    <div className="space-y-4">
      <TextField isRequired isInvalid={Boolean(errors.email)}>
        <Label>Correo electrónico</Label>
        <Input
          type="email"
          value={values.email}
          placeholder="tu@email.com"
          onChange={(event) => onChange('email', event.target.value)}
        />
        <ErrorText message={errors.email} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.password)}>
        <Label>Contraseña</Label>
        <Input
          type="password"
          value={values.password}
          onChange={(event) => onChange('password', event.target.value)}
        />
        <Description>Mínimo 8 caracteres.</Description>
        <ErrorText message={errors.password} />
      </TextField>

      <TextField isRequired isInvalid={Boolean(errors.passwordConfirmation)}>
        <Label>Confirmar contraseña</Label>
        <Input
          type="password"
          value={values.passwordConfirmation}
          onChange={(event) =>
            onChange('passwordConfirmation', event.target.value)
          }
        />
        <ErrorText message={errors.passwordConfirmation} />
      </TextField>
    </div>
  );
}
```

- [ ] **Step 3: Crear el paso de confirmación**

```tsx
// client/src/components/auth/ConfirmationStep.tsx
import { Button } from '@heroui/react';

import type { AccessData, PersonalData } from '@/types/auth';

type Props = {
  personal: PersonalData;
  access: AccessData;
  isSubmitting: boolean;
  onBack: () => void;
  onConfirm: () => void;
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-gray-200 py-2 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

export function ConfirmationStep({
  personal,
  access,
  isSubmitting,
  onBack,
  onConfirm,
}: Props) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Revisá tus datos</h2>
      <div>
        <Row label="Nombre" value={personal.nombre} />
        <Row label="Apellido" value={personal.apellido} />
        <Row label="Número de documento" value={personal.numeroDocumento} />
        <Row label="Fecha de nacimiento" value={personal.fechaNacimiento} />
        <Row label="Sexo" value={personal.sexo} />
        <Row label="Teléfono" value={personal.telefono} />
        <Row label="Domicilio" value={personal.domicilio} />
        <Row label="Correo electrónico" value={access.email} />
      </div>
      <div className="flex gap-3">
        <Button
          variant="ghost"
          className="w-full"
          isDisabled={isSubmitting}
          onPress={onBack}
        >
          Volver
        </Button>
        <Button
          variant="primary"
          className="w-full"
          isDisabled={isSubmitting}
          onPress={onConfirm}
        >
          {isSubmitting ? 'Registrando…' : 'Confirmar registro'}
        </Button>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Crear la página del wizard**

```tsx
// client/src/pages/auth/SignUp.tsx
import { Button, Card } from '@heroui/react';
import { useNavigate } from 'react-router';

import { AccessDataStep } from '@/components/auth/AccessDataStep';
import { ConfirmationStep } from '@/components/auth/ConfirmationStep';
import { PersonalDataStep } from '@/components/auth/PersonalDataStep';
import { SignUpProvider, useSignUpContext } from '@/context/SignUpContext';

const PASOS = ['Datos personales', 'Datos de acceso', 'Confirmación'] as const;

function SignUpContent() {
  const navigate = useNavigate();
  const {
    step,
    personal,
    access,
    personalErrors,
    accessErrors,
    serverError,
    isSubmitting,
    setPersonalField,
    setAccessField,
    goNext,
    goBack,
    confirm,
  } = useSignUpContext();

  if (step === 3) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <Card className="w-full max-w-md">
          <Card.Header>
            <Card.Title>¡Registro exitoso!</Card.Title>
            <Card.Description>
              Tu cuenta fue creada correctamente.
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <Button
              variant="primary"
              className="w-full"
              onPress={() => navigate('/auth/sign-in')}
            >
              Ir a iniciar sesión
            </Button>
          </Card.Content>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-lg">
        <Card.Header>
          <Card.Title>Crear cuenta</Card.Title>
          <Card.Description>
            Paso {step + 1} de 3 · {PASOS[step]}
          </Card.Description>
        </Card.Header>
        <Card.Content className="space-y-4">
          {serverError ? (
            <p
              role="alert"
              className="rounded-md bg-red-50 p-3 text-sm text-red-600"
            >
              {serverError}
            </p>
          ) : null}

          {step === 0 ? (
            <PersonalDataStep
              values={personal}
              errors={personalErrors}
              onChange={setPersonalField}
            />
          ) : null}

          {step === 1 ? (
            <AccessDataStep
              values={access}
              errors={accessErrors}
              onChange={setAccessField}
            />
          ) : null}

          {step === 2 ? (
            <ConfirmationStep
              personal={personal}
              access={access}
              isSubmitting={isSubmitting}
              onBack={goBack}
              onConfirm={confirm}
            />
          ) : null}

          {step < 2 ? (
            <div className="flex gap-3">
              {step > 0 ? (
                <Button variant="ghost" className="w-full" onPress={goBack}>
                  Volver
                </Button>
              ) : null}
              <Button variant="primary" className="w-full" onPress={goNext}>
                Continuar
              </Button>
            </div>
          ) : null}
        </Card.Content>
      </Card>
    </main>
  );
}

function SignUp() {
  return (
    <SignUpProvider>
      <SignUpContent />
    </SignUpProvider>
  );
}

export default SignUp;
```

- [ ] **Step 5: Crear el placeholder de inicio de sesión**

```tsx
// client/src/pages/auth/SignIn.tsx
import { Button, Card } from '@heroui/react';
import { useNavigate } from 'react-router';

function SignIn() {
  const navigate = useNavigate();

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>Iniciar sesión</Card.Title>
          <Card.Description>Disponible próximamente.</Card.Description>
        </Card.Header>
        <Card.Content>
          <Button
            variant="primary"
            className="w-full"
            onPress={() => navigate('/auth/sign-up')}
          >
            Crear una cuenta
          </Button>
        </Card.Content>
      </Card>
    </main>
  );
}

export default SignIn;
```

- [ ] **Step 6: Crear el archivo de rutas**

```tsx
// client/src/routes/AppRoutes.tsx
import { Route, Routes } from 'react-router';

import Home from '@/pages/Home';
import NotFound from '@/pages/NotFound';
import SignIn from '@/pages/auth/SignIn';
import SignUp from '@/pages/auth/SignUp';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/auth/sign-up" element={<SignUp />} />
      <Route path="/auth/sign-in" element={<SignIn />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
```

- [ ] **Step 7: Conectar `App.tsx` con las rutas**

```tsx
// client/src/App.tsx
import { AppRoutes } from '@/routes/AppRoutes';

function App() {
  return <AppRoutes />;
}

export default App;
```

- [ ] **Step 8: Agregar el acceso al registro desde Home (CA01)**

En `client/src/pages/Home.tsx`: importar `useNavigate` de `react-router`, declarar `const navigate = useNavigate();` dentro del componente y agregar el botón dentro de `<Card.Content>`, después de `</CodeBlock>`:

```tsx
import { useNavigate } from 'react-router';

// dentro del componente, antes del return
const navigate = useNavigate();

// dentro de <Card.Content>, después de </CodeBlock>
<Button
  variant="ghost"
  className="w-full"
  onPress={() => navigate('/auth/sign-up')}
>
  Crear una cuenta
</Button>
```

- [ ] **Step 9: Verificar tipos, lint y build**

Run (en `client/`): `npm run lint && npm run build`
Expected: PASS. Si `Radio`/`RadioGroup` no exponen la composición esperada, revisar los exports reales en `client/node_modules/@heroui/react/dist/components/radio` y ajustar.

- [ ] **Step 10: Commit**

```bash
git add client/src/components client/src/pages client/src/routes client/src/App.tsx
git commit -m "feat(client): add sign-up wizard, auth pages and routes"
```

---

### Task 12: Stories de Storybook de los pasos (client)

**Files:**
- Create: `client/src/stories/SignUpSteps.stories.tsx`

**Interfaces:**
- Consumes: `PersonalDataStep`, `AccessDataStep`, `ConfirmationStep`, tipos de `@/types/auth`.
- Produces: stories documentadas para los tres pasos.

- [ ] **Step 1: Crear las stories**

```tsx
// client/src/stories/SignUpSteps.stories.tsx
import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { AccessDataStep } from '@/components/auth/AccessDataStep';
import { ConfirmationStep } from '@/components/auth/ConfirmationStep';
import { PersonalDataStep } from '@/components/auth/PersonalDataStep';
import type {
  AccessData,
  FieldErrors,
  PersonalData,
} from '@/types/auth';

const meta = {
  title: 'Auth/Pasos de registro',
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const personalInicial: PersonalData = {
  nombre: 'Ana',
  apellido: 'Pérez',
  numeroDocumento: '30123456',
  fechaNacimiento: '1990-05-14',
  sexo: 'Femenino',
  telefono: '+54 11 5555 1234',
  domicilio: 'Av. Siempre Viva 742',
};

const accessInicial: AccessData = {
  email: 'ana@example.com',
  password: 'secreto123',
  passwordConfirmation: 'secreto123',
};

export const DatosPersonales: Story = {
  name: 'Datos personales',
  render: () => {
    const [values, setValues] = useState(personalInicial);
    return (
      <div className="w-96">
        <PersonalDataStep
          values={values}
          errors={{}}
          onChange={(field, value) =>
            setValues((previous) => ({ ...previous, [field]: value }))
          }
        />
      </div>
    );
  },
};

export const DatosPersonalesConErrores: Story = {
  name: 'Datos personales con errores',
  render: () => {
    const [values, setValues] = useState<PersonalData>({
      ...personalInicial,
      nombre: '',
      numeroDocumento: '30A12',
    });
    const errors: FieldErrors<PersonalData> = {
      nombre: 'Ingresá tu nombre.',
      numeroDocumento: 'El número de documento debe contener solo dígitos.',
    };
    return (
      <div className="w-96">
        <PersonalDataStep
          values={values}
          errors={errors}
          onChange={(field, value) =>
            setValues((previous) => ({ ...previous, [field]: value }))
          }
        />
      </div>
    );
  },
};

export const DatosDeAcceso: Story = {
  name: 'Datos de acceso',
  render: () => {
    const [values, setValues] = useState(accessInicial);
    return (
      <div className="w-96">
        <AccessDataStep
          values={values}
          errors={{}}
          onChange={(field, value) =>
            setValues((previous) => ({ ...previous, [field]: value }))
          }
        />
      </div>
    );
  },
};

export const Confirmacion: Story = {
  name: 'Confirmación',
  render: () => (
    <div className="w-96">
      <ConfirmationStep
        personal={personalInicial}
        access={accessInicial}
        isSubmitting={false}
        onBack={() => {}}
        onConfirm={() => {}}
      />
    </div>
  ),
};
```

- [ ] **Step 2: Verificar lint, typecheck y build de Storybook**

Run (en `client/`): `npm run lint && npx tsc -b && npm run build-storybook`
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git add client/src/stories/SignUpSteps.stories.tsx
git commit -m "docs(client): add storybook stories for sign-up steps"
```

---

### Task 13: Documentar el layering del client en AGENTS.md

**Files:**
- Modify: `AGENTS.md`

**Interfaces:**
- Consumes: nada.
- Produces: sección `Architecture — client / native` actualizada con el layering del client.

**Nota:** La sección `Architecture — client / native` ya fue actualizada en `AGENTS.md` durante la refinación del plan (fuera del loop de tareas). Este task sólo verifica y commitea.

- [ ] **Step 1: Verificar la sección**

Confirmar que `AGENTS.md` contiene la tabla de carpetas del client, la regla `routes → pages → context/hooks → services → lib`, y la prohibición de `fetch` directo en `components`/`pages`.

- [ ] **Step 2: Commit**

```bash
git add AGENTS.md
git commit -m "docs(repo): document client layered architecture"
```

---

### Task 14: Verificación final

**Files:**
- Sin cambios de código; sólo formato y verificación.

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: rama verde.

- [ ] **Step 1: Formatear**

Run (en `server/`): `npm run format`
Run (en `client/`): `npm run format`
Expected: sin cambios pendientes de formato.

- [ ] **Step 2: Suite completa del server**

Run (en `server/`): `npm test && npm run typecheck && npm run lint`
Expected: PASS.

- [ ] **Step 3: Build del client**

Run (en `client/`): `npm run build && npm run lint`
Expected: PASS.

- [ ] **Step 4: Revisar el diff contra la spec**

Verificar manualmente contra `docs/specs/001-sign-up.md`:
- CA01: Home → `/auth/sign-up`; ruta existe en `routes/AppRoutes.tsx`.
- CA02/CA03: wizard de 3 pasos con validación y obligatoriedad indicada.
- CA04/CA05: 409 de documento/email con mensajes.
- CA06: no se avanza con errores del paso (`goNext`).
- CA07: resumen + confirmación (`ConfirmationStep`).
- CA08: `withTransaction` → `persona` + `usuario`.
- CA09: 201 + pantalla de éxito + acceso a `/auth/sign-in`.
- CA10: errores sin datos sensibles + transacción sin registro parcial.

- [ ] **Step 5: Commit final (si quedaron cambios de formato)**

```bash
git add -A
git commit -m "style: format sign-up implementation"
```
