# Modelo completo: 26 tablas (profesionales, estudios, turnos, farmacia) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: usar `superpowers:subagent-driven-development` o `superpowers:executing-plans`. Pasos con checkbox.

**Goal:** Incorporar las 26 tablas del MER (Anexo A) como schema Drizzle + migraciones, y exponer los cinco dominios resultantes por API REST con autorización por rol y por hospital.

**Architecture:** 5 dominios (profesional, estudio, turno, farmaco, lote) implementados con el layering del server `routes → controllers → services → repositories → db`. El estado actual de un turno, receta, lote o estudio se deriva de la última fila de su tabla `Estado*` (entidad débil con PK `(padre, numero)`); el padre **no** tiene columna `estado`. Se agrega `validateQuery` y `validateParams` al middleware de validación existente.

**Tech Stack:** Express 5, Drizzle ORM 0.45, PostgreSQL 17, Zod 4, Vitest + supertest.

**MER de origen:** ver **Anexo A** al final de este documento. Las 26 tablas están ya normalizadas a Drizzle en las Tasks 2 a 6; el anexo conserva el MER original solo como referencia de procedencia. No hay spec en `docs/specs/` para esta historia; si se requiere, escribir `docs/specs/007-modelo-completo.md` antes de implementar.

**Nota de ejecución:** el usuario no pidió commits; dejar la implementación en el working tree para su review final. No ejecutar `git add` / `git commit`.

---

## División en chats

Implementar **un chat por bloque**, en este orden. El orden es estricto: las FKs entre dominios obligan a respetar la secuencia, y `createRequireActor` (Task 7) debe existir antes de cualquier módulo de API.

```
Chat 1 ──> Chat 2 ──> Chat 3 ──> Chat 4 ──> Chat 5
   │            │          │          │
   └────────────┴──────────┴──────────┴──────────┴──> Chat 6 ──> Chat 7 ──> Chat 8 ──> Chat 9 ──> Chat 10 ──> Chat 11
```

| # | Tasks | Entrega | Gate de verificación |
| --- | --- | --- | --- |
| 1 | 1 + 2 | `validateQuery` / `validateParams` + migración `0004` profesionales (6 tablas) | `npm test -- validate-middleware` PASS · `npm test -- migrations` PASS · `db:generate` reporta **"No schema changes"** |
| 2 | 3 | Migración `0005` catálogo (8 tablas) | `npm test -- migrations` PASS · `db:generate` → "No schema changes" |
| 3 | 4 | Migración `0006` estudios (3 tablas); introduce el patrón `Estado*` | PASS · verificar `PRIMARY KEY("id_estudio","numero")` y `"numero" serial` |
| 4 | 5 | Migración `0007` turnos (4 tablas); mayor riesgo SQL del plan | PASS · `hora_inicio` como `time` · `en_atencion` sin acento · FK compuesta de `visita` acepta el orden |
| 5 | 6 | Migración `0008` farmacia (5 tablas) | PASS · `vencido` en el enum · 3 checks de `retiro` + 1 de `lote` |
| 6 | 7 | `createRequireActor` + `PacienteRepository.buscarPorUsuario` | `npm test -- authorize-middleware` PASS sin regresiones |
| 7 | 8 + 9 | Módulos `profesional` + `estudio`; establece el esqueleto de 6 archivos | `npm test -- profesional` PASS · `npm test -- estudio` PASS |
| 8 | 10 | Módulo `turno`, el más grande | `npm test -- turno` PASS, en particular los 6 casos de `turno-service.test.ts` |
| 9 | 11 | Módulo `farmaco` (catálogo) | `npm test -- farmaco` PASS |
| 10 | 12 | Módulo `lote` (stock, recetas, retiros) | `npm test -- lote` PASS, en particular los 5 casos transaccionales |
| 11 | 13 | Verificación final | `npm test` · `typecheck` · `lint` · `format:check` verdes + los 5 SQL de smoke |

### Por qué estos cortes

- **Chats 1–5 son de schema, uno por migración.** Cada migración es un `db:migrate` reversible por separado, y el gate de cada chat es el paso "revisar el SQL a mano" más "extender `migrations.test.ts`". Si `db:generate` produce algo inesperado en un chat, se corrige ahí sin arrastrar los otros cuatro.
- **Chat 3 va antes que 4 y 5** porque `0006` introduce el patrón `Estado*` (PK compuesta + `serial` + enum compartido) sobre el caso más simple: una sola tabla de estados. Los chats 4 y 5 replican el patrón ya validado y agregan las dificultades propias de cada dominio.
- **Chat 6 va después de todo el schema** y antes de cualquier módulo de API, porque `createRequireActor` es la pieza que consumen los cinco. Hacerlo antes obligaría a tocar el mismo middleware dos veces.
- **Chat 7 combina los dos módulos más simples.** El primero define el esqueleto de 6 archivos; el segundo lo replica a mitad de costo. `turno` y `lote` quedan solos porque tienen lógica transaccional propia que no conviene mezclar.
- **Chat 11 solo verifica.** No debería necesitar escribir código salvo que aparezca un bug.

### Prompt por chat

```
Implementá las Tasks N a M de docs/plans/007-modelo-completo.md.
Leé solo esa sección del plan y seguí los Steps en orden.
No toques otras tasks ni modifiques docs/plans/007-modelo-completo.md.
Al final corré el gate de verificación de la tabla y reportá el resultado.
```

### Riesgo por chat

| Chat | Lo que puede salir mal |
| --- | --- |
| 1 | La cadena `profesional → medico` con PK = FK. Verificar el orden de los `CREATE TABLE`. |
| 2 | `contraindicado_con` con dos FKs al mismo `farmaco.id`: drizzle debe generar nombres de constraint distintos. |
| 4 | El `check` de horas y el `ON DELETE restrict` de `especialidad`. Si `check()` no emite la constraint, agregarla a mano al `.sql`. |
| 4 | La FK compuesta de `visita`: si el orden de columnas no coincide con la PK de `estado_turno`, `db:migrate` falla. Es el punto de mayor riesgo del plan. |
| 5 | El `check` de paridad de `retiro`: si drizzle no lo emite, agregarlo a mano. |
| 6 | `createRequireActor` cambia el contrato de authz; verificar que `/auth` y `/dashboard` sigan verde. |
| 8 | El `LEFT JOIN LATERAL` para el estado actual, y el orden de middlewares `validateQuery → requireActor`. |
| 10 | La concurrencia del descuento de stock: el `check` de la base no alcanza, el guard va en el `UPDATE`. |

---

## Decisiones de modelado

Resueltas con el usuario antes de implementar. No reabrir sin consultarle.

| Tema | Decisión | Motivo |
| --- | --- | --- |
| Tipo de PK | `uuid` + `defaultRandom()` | AGENTS.md; el MER proposing `int` |
| Herencia | Cadena `persona → profesional → medico/enfermero/farmaceuta`, FK como PK | Conserva la convención de `paciente` y el invariante "médico ⇒ profesional" |
| Estado actual | Sin columna `estado` en el padre; se deriva de la última fila de `Estado*` | Evita desnormalización y escrituras dobles |
| Entidades débiles | `Estado*` con PK `(padre, numero)` y `numero serial` **global por tabla** | La secuencia global evita la carrera de `MAX(numero)+1` y mantiene el orden cronológico por padre |
| `Consultorio` | `id uuid PK` + `numero integer NOT NULL` + unique parcial `(id_hospital, numero)` | `numero` es único por hospital, no global |
| Junction tables | `id uuid PK` + unique parcial sobre el par | Permite baja lógica y re-alta sin conflicto (patrón de `usuario_rol`, migración 0001) |
| Unicidad | Parcial `where fecha_baja is null` en todo lo único | Coherente con soft delete |
| Enums | snake_case lowercase | `sexo` queda como está (el client depende de `'Masculino' \| 'Femenino' \| 'Otro'`); inconsistencia documentada, no se corrige |
| Tenant | `id_hospital NOT NULL` en `turno`, `lote`, `consultorio`, `receta`; **nullable** en `estudio` | `estudio` admite estudios sin hospital asociado |
| Matrícula | `varchar(20)`, única **por profesión** (3 tablas separadas) | Una persona puede ser médico, enfermero y/o farmacéutico, con una matrícula por profesión |
| `numero_matricula` | `varchar(20)`, no `int` | Las matrículas son alfanuméricas (`MP 12345`) |
| `hora_inicio` / `hora_fin` | `time()`, no `timestamp` | Son horas del día; `Turno.fecha` ya es `date` |
| `Farmaco.cantidad` | Se mantiene | Es el contenido **total del envase** (20 comprimidos de 500 mg = 10000 mg; un frasco de 120 ml con 120 mg/5 ml = 2880 mg), no la dosis por unidad ni el stock |
| `Receta` | Es la prescripción de **un** fármaco | Si un médico indica 2 fármacos se generan 2 recetas |
| `estudio.id_hospital` | FK nullable con `onDelete: 'set null'` | Una FK nullable no puede referenciar un hospital inexistente |
| `estado_lote` | Incluye `'vencido'` | `lote.fecha_vencimiento` necesita un estado que lo represente |

### Desviaciones respecto del MER original

1. `estado_turno.numero_consultorio` + `estado_turno.id_hospital` se reemplazan por **`estado_turno.id_consultorio`** → `consultorio.id`. Sin la PK compuesta no hay FK compuesta.
2. `receta.id_medico` se renombra a **`receta.id_persona`** (referencia `medico.id_persona`), igual que `turno.id_persona`.
3. `contraindicado_con.id_farmaco` duplicado → `id_farmaco` + **`id_farmaco_relacionado`**.
4. `hora_inicio` / `hora_fin` pasan de `timestamp` a `time`.
5. `en_atención` → `en_atencion` (sin acento).
6. Se agrega `estado_lote.vencido`.

### Enums

```ts
// Declarados en el archivo del padre del dominio; importados por su tabla Estado*.
estado_estudioEnum = pgEnum('estado_estudio', ['pendiente', 'en_revision', 'aceptado'])
estado_turnoEnum   = pgEnum('estado_turno', ['disponible', 'solicitado', 'en_espera', 'en_atencion', 'atendido', 'cancelado'])
estado_recetaEnum  = pgEnum('estado_receta', ['disponible', 'consumida', 'vencida'])
estado_loteEnum    = pgEnum('estado_lote', ['disponible', 'vencido', 'defectuoso', 'descartado', 'consumido'])
```

## Global Constraints

- TypeScript `strict`; imports relativos en `server` con extensión `.js` (NodeNext).
- Layering server `routes → controllers → services → repositories → db`; `services`/`repositories` no importan Express.
- Identificadores en inglés (camelCase); dominio DB, columnas y comentarios en español. Comentarios sin tildes.
- Nombres de tabla singulares y `snake_case`. Un archivo por tabla en `server/src/db/schema/`.
- Toda tabla lleva `fecha_baja timestamptz`, `fecha_alta` y `fecha_actualizacion` (`withTimezone: true`, `defaultNow()`).
- Toda FK declara `onDelete` explícito.
- **No usar `npm run db:push`.** Solo `db:generate` + `db:migrate` + revisión manual del SQL.
- Nota sobre `NULLS NOT DISTINCT`: no hace falta ningún parche manual en las 5 migraciones nuevas, porque ningún índice único nuevo incluye una columna nullable (todas las columnas de las claves únicas son `NOT NULL`). La migración 0001 sí lo necesitó y allí se aplicó a mano.
- Rol referenciado por `ROLES.*`, nunca UUID hardcodeado.
- Prettier: single quotes, semicolons, trailing commas. Correr `npm run format` antes de terminar.
- Conventional Commits `type(scope): descripción`, scope `server` o `docs`.

## Review Focus

1. **Invariante de herencia**: un `medico` no puede existir sin su fila en `profesional` (FK `medico.id_persona → profesional.id_persona`). Borrar `persona` debe cascadear hasta `medico`.
2. **Orden de la FK compuesta**: `visita` y `retiro` referencian `Estado*` con `foreignKey({ columns: [idTurno, numeroEstadoTurno], foreignColumns: [idTurno, numero] })`. Postgres exige que el orden de columnas coincida con un índice único; si se invierte, `db:migrate` falla.
3. **Paridad de nulos en `retiro`**: `(id_receta = 5, numero_estado_receta = NULL)` debe ser rechazado por el `check`. Sin ese `check`, Postgres aplica `MATCH SIMPLE` y saltea la FK en silencio.
4. **Secuencia global de `numero`**: dos turnos distintos pueden tener cada uno su `estado_turno.numero = 1`. El `numero` ordena dentro del padre, no globalmente de forma contigua.
5. **Checks de dominio**: `lote` rechaza `cantidad_disponible` negativa o mayor que `cantidad`; `turno` rechaza `hora_fin <= hora_inicio`; `contraindicado_con` rechaza la auto-referencia.
6. **Re-alta tras baja lógica**: dos filas con el mismo `numero_matricula` pueden coexistir si una tiene `fecha_baja`; no pueden coexistir ambas activas.
7. **Tenant scoping**: `estudio.id_hospital` queda `NULL` si se da de baja el hospital (`set null`); `receta.id_hospital` es `NOT NULL` y se borra en cascada. Un `PACIENTE` no puede leer estudios ni recetas de otro paciente.
8. **Transaccionalidad de estado**: crear un turno inserta también su `estado_turno` inicial con `estado = 'disponible'`. Si el `INSERT` del `Estado*` falla, no queda turno huérfano.
9. **Horas**: `hora_inicio` y `hora_fin` se guardan y devuelven como `time` (HH:mm:ss), nunca como timestamp con zona.

---

## Task 1: Middlewares `validateQuery` y `validateParams`

**Files:**
- Modify: `server/src/middleware/validate.ts`
- Test: `server/tests/validate-middleware.test.ts`

**Interfaces:**
- Consumes: `AppError` de `src/lib/http-error.js` (ya usado por `validateBody`).
- Produces:
  - `validateQuery(schema: ZodType): RequestHandler` → escribe `res.locals.query`
  - `validateParams(schema: ZodType): RequestHandler` → escribe `res.locals.params`
  - `validateBody` sin cambios de comportamiento.

**Contexto técnico:** en Express 5 `req.query` es un getter, no se puede asignar. Por eso los tres middlewares leen de `req.*` pero escriben el resultado validado en `res.locals.*`.

- [ ] **Step 1: Escribir el test que falla**

```ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  validateBody,
  validateParams,
  validateQuery,
} from '../src/middleware/validate.js';

function appWith(handler: express.RequestHandler, path = '/x') {
  const app = express();
  app.use(express.json());
  app.all(path, handler);
  app.all(
    '/y',
    handler,
    (_req, res) => {
      res.json({ ok: true });
    },
  );
  app.use(
    (
      error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      const appError = error as {
        status: number;
        code: string;
        details?: unknown;
      };
      res.status(appError.status).json({
        error: { code: appError.code, details: appError.details },
      });
    },
  );
  return app;
}

const querySchema = z.object({
  pagina: z.coerce.number().int().min(1),
});

const paramsSchema = z.object({ id: z.uuid() });

describe('validateQuery', () => {
  it('escribe el dato coerceceado en res.locals.query', async () => {
    const res = await request(appWith(validateQuery(querySchema), '/y')).get(
      '/y?pagina=3',
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it('responde 400 con details cuando la query no valida', async () => {
    const res = await request(
      appWith(validateQuery(querySchema)),
    ).get('/x?pagina=abc');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([
      { field: 'query.pagina', message: expect.any(String) },
    ]);
  });
});

describe('validateParams', () => {
  it('valida y escribe res.locals.params', async () => {
    const res = await request(
      appWith(validateParams(paramsSchema), '/y'),
    ).get('/y');
    expect(res.status).toBe(200);
  });

  it('responde 400 con el nombre del campo cuando el id no es uuid', async () => {
    const res = await request(
      appWith(validateParams(paramsSchema)),
    ).get('/x?id=no-es-uuid');
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: 'params.id', message: expect.any(String) },
    ]);
  });
});

describe('validateBody', () => {
  it('mantiene el comportamiento existente', async () => {
    const res = await request(appWith(validateBody(querySchema))).post('/x', {
      pagina: 2,
    });
    expect(res.status).toBe(200);
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npm test -- validate-middleware` (desde `server`)
Expected: FAIL — `validateQuery` is not a function.

- [ ] **Step 3: Implementar**

Reemplazar `server/src/middleware/validate.ts` por:

```ts
import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';

import { AppError } from '../lib/http-error.js';

type Fuente = 'body' | 'query' | 'params';

type ResultadoValidacion =
  | { success: true; data: unknown }
  | { success: false; issues: { field: string; message: string }[] };

function validar(
  schema: ZodType,
  valor: unknown,
  fuente: Fuente,
): ResultadoValidacion {
  const result = schema.safeParse(valor);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return {
    success: false,
    issues: result.error.issues.map((issue) => ({
      field: [fuente, issue.path.join('.')].filter(Boolean).join('.'),
      message: issue.message,
    })),
  };
}

function reject(issues: { field: string; message: string }[]): AppError {
  return new AppError(
    400,
    'VALIDATION_ERROR',
    'Hay datos invalidos en la formulario.',
    issues,
  );
}

// En Express 5 req.query es un getter: el resultado se escribe en res.locals.
export function validateBody(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = validar(schema, req.body, 'body');
    if (!result.success) {
      next(reject(result.issues));
      return;
    }
    res.locals.body = result.data;
    next();
  };
}

export function validateQuery(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = validar(schema, req.query, 'query');
    if (!result.success) {
      next(reject(result.issues));
      return;
    }
    res.locals.query = result.data;
    next();
  };
}

export function validateParams(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = validar(schema, req.params, 'params');
    if (!result.success) {
      next(reject(result.issues));
      return;
    }
    res.locals.params = result.data;
    next();
  };
}
```

> Al extraer el helper, el `field` de `validateBody` pasa a `'nombre'` en vez de `'body'` porque `issue.path` ya viene poblado. Si `auth-schemas.test.ts` o `auth-routes.test.ts` assertan el string literal `'body'` para un error de raíz, actualizar esas aserciones o mantener el comportamiento previo con `issue.path.join('.') || fuente`.

- [ ] **Step 4: Correr y verificar que pasa**

Run: `npm test -- validate-middleware` → PASS (5 tests).
Run: `npm test -- auth` → PASS (sin regresiones en `validateBody`).

---

## Task 2: Schema y migración `0004` — profesionales

**Files:**
- Create: `server/src/db/schema/profesional.ts`
- Create: `server/src/db/schema/medico.ts`
- Create: `server/src/db/schema/enfermero.ts`
- Create: `server/src/db/schema/farmaceuta.ts`
- Create: `server/src/db/schema/especialidad.ts`
- Create: `server/src/db/schema/medico_especialidad.ts`
- Modify: `server/src/db/schema/index.ts`
- Test: `server/tests/migrations.test.ts`

**Interfaces:**
- Consumes: `persona.id`.
- Produces: `profesional`, `medico`, `enfermero`, `farmaceuta`, `especialidad`, `medicoEspecialidad`.

- [ ] **Step 1: Crear los seis archivos**

`server/src/db/schema/profesional.ts`:

```ts
import { pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';

import { persona } from './persona.js';

// Marca que la persona es profesional de la salud. Los subtipos (medico,
// enfermero, farmaceuta) cuelgan de esta tabla.
export const profesional = pgTable('profesional', {
  idPersona: uuid('id_persona')
    .primaryKey()
    .references(() => persona.id, { onDelete: 'cascade' }),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
```

`server/src/db/schema/medico.ts`:

```ts
import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';

import { profesional } from './profesional.js';

export const medico = pgTable(
  'medico',
  {
    idPersona: uuid('id_persona')
      .primaryKey()
      .references(() => profesional.idPersona, { onDelete: 'cascade' }),
    numeroMatricula: varchar('numero_matricula', { length: 20 }).notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Unicidad solo entre medicos activos: una matricula liberada por una baja
    // logica puede volver a asignarse.
    uniqueIndex('medico_numero_matricula_activo_idx')
      .on(table.numeroMatricula)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
```

`server/src/db/schema/enfermero.ts` y `server/src/db/schema/farmaceuta.ts`: idénticos a `medico.ts`, cambiando el nombre de la tabla, el export y el nombre del índice (`enfermero_numero_matricula_activo_idx`, `farmaceuta_numero_matricula_activo_idx`).

`server/src/db/schema/especialidad.ts`:

```ts
import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';

export const especialidad = pgTable(
  'especialidad',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    nombre: varchar('nombre', { length: 100 }).notNull(),
    descripcion: varchar('descripcion', { length: 255 }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('especialidad_nombre_activo_idx')
      .on(table.nombre)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
```

`server/src/db/schema/medico_especialidad.ts`:

```ts
import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { especialidad } from './especialidad.js';
import { medico } from './medico.js';

export const medicoEspecialidad = pgTable(
  'medico_especialidad',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idPersona: uuid('id_persona')
      .notNull()
      .references(() => medico.idPersona, { onDelete: 'cascade' }),
    idEspecialidad: uuid('id_especialidad')
      .notNull()
      .references(() => especialidad.id, { onDelete: 'cascade' }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('medico_especialidad_asignacion_activa_idx')
      .on(table.idPersona, table.idEspecialidad)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
```

- [ ] **Step 2: Registrar los exports en `index.ts`**

Agregar en orden alfabético, reusando los exports ya presentes:

```ts
export * from './enfermero.js';
export * from './especialidad.js';
export * from './farmaceuta.js';
export * from './medico.js';
export * from './medico_especialidad.js';
export * from './profesional.js';
```

- [ ] **Step 3: Generar la migración**

Run: `npm run db:generate` (desde `server`)
Expected: `src/db/migrations/0004_*.sql` con 6 `CREATE TABLE`, 6 `CREATE TYPE`? no — sin enums; 4 `CREATE UNIQUE INDEX ... WHERE "fecha_baja" IS NULL` y las FKs como `ALTER TABLE ... ADD CONSTRAINT`.

- [ ] **Step 4: Revisar el SQL a mano**

Verificar: (a) el orden de los `CREATE TABLE` pone `profesional` antes que sus subtipos; (b) la PK de `medico` es `PRIMARY KEY("id_persona")`; (c) los índices únicos no llevan `NULLS NOT DISTINCT` y eso está bien porque `numero_matricula` y `nombre` son `NOT NULL`.

- [ ] **Step 5: Migrar**

Run: `npm run db:migrate`
Expected: aplicada sin error.

- [ ] **Step 6: Extender `migrations.test.ts`**

Agregar un bloque siguiendo el patrón existente:

```ts
describe('migración 0004: profesionales', () => {
  const migration = readMigration('0004_');

  it.each([
    'medico_numero_matricula_activo_idx',
    'enfermero_numero_matricula_activo_idx',
    'farmaceuta_numero_matricula_activo_idx',
    'especialidad_nombre_activo_idx',
    'medico_especialidad_asignacion_activa_idx',
  ])('el índice %s es único y parcial sobre filas activas', (indexName) => {
    const statement = statementWith(migration, indexName);
    expect(statement).toContain('CREATE UNIQUE INDEX');
    expect(statement).toContain('WHERE "fecha_baja" IS NULL');
  });

  it.each(['profesional', 'medico', 'enfermero', 'farmaceuta'])(
    '%s usa id_persona como clave primaria',
    (tabla) => {
      expect(migration).toContain(
        `CREATE TABLE "${tabla}" (\n\t"id_persona" uuid PRIMARY KEY NOT NULL`,
      );
    },
  );

  it('la FK de los subtipos apunta a profesional.id_persona', () => {
    for (const tabla of ['medico', 'enfermero', 'farmaceuta']) {
      expect(migration).toContain(
        `ALTER TABLE "${tabla}" ADD CONSTRAINT "${tabla}_id_persona_profesional_id_persona_fk"`,
      );
    }
  });
});
```

- [ ] **Step 7: Documentar el dominio**

Crear `docs/models/profesional/profesional.sql`, `medico/medico.sql`, `enfermero/enfermero.sql`, `farmaceuta/farmaceuta.sql`, `especialidad/especialidad.sql`, `medico_especialidad/medico_especialidad.sql`, y registrar las FKs en `docs/models/mer.sql` siguiendo la convención `fk_<origen>_<destino>`.

---

## Task 3: Schema y migración `0005` — catálogo de farmacia

**Files:**
- Create: `server/src/db/schema/farmaco.ts`
- Create: `server/src/db/schema/principio_activo.ts`
- Create: `server/src/db/schema/excipiente.ts`
- Create: `server/src/db/schema/farmaco_pa.ts`
- Create: `server/src/db/schema/farmaco_ex.ts`
- Create: `server/src/db/schema/condicion.ts`
- Create: `server/src/db/schema/contraindicado_con.ts`
- Create: `server/src/db/schema/contraindicado_en.ts`
- Modify: `server/src/db/schema/index.ts`
- Test: `server/tests/migrations.test.ts`

**Interfaces:**
- Consumes: nada de las 26 tablas nuevas (esta migración no depende de ningún dominio previo).
- Produces: `farmaco`, `principioActivo`, `excipiente`, `farmacoPA`, `farmacoEX`, `condicion`, `contraindicadoCon`, `contraindicadoEn`.

- [ ] **Step 1: Crear los ocho archivos**

`server/src/db/schema/farmaco.ts`:

```ts
import { pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

// Catalogo de farmacos. `cantidad` es el contenido total del envase (20
// comprimidos de 500 mg = 10000 mg) junto con `unidad`; el stock real vive en
// `lote`. No confundir con la dosis por unidad que figura en el nombre.
export const farmaco = pgTable('farmaco', {
  id: uuid('id').primaryKey().defaultRandom(),
  nombreComercial: text('nombre_comercial').notNull(),
  descripcion: text('descripcion'),
  presentacion: varchar('presentacion', { length: 100 }),
  cantidad: integer('cantidad'),
  unidad: varchar('unidad', { length: 20 }),
  laboratorio: text('laboratorio'),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
```

> Agregar `integer` al import de `drizzle-orm/pg-core`.

`server/src/db/schema/principio_activo.ts`:

```ts
import { pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const principioActivo = pgTable('principio_activo', {
  id: uuid('id').primaryKey().defaultRandom(),
  codigoAtc: varchar('codigo_atc', { length: 20 }),
  nombreGenerico: varchar('nombre_generico', { length: 100 }).notNull(),
  nombreQuimico: varchar('nombre_quimico', { length: 100 }),
  descripcion: text('descripcion'),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
```

`server/src/db/schema/excipiente.ts`: idéntico a `principio_activo.ts` con `nombreGenerico`, `nombreQuimico`, `descripcion` y `observaciones` (ambos `text`), sin `codigoAtc`.

`server/src/db/schema/condicion.ts`: `id`, `nombre varchar(100) NOT NULL`, `tipo varchar(100)`, `descripcion text` + timestamps, con unique parcial `condicion_nombre_activo_idx` sobre `nombre` (patrón de `especialidad`).

`server/src/db/schema/farmaco_pa.ts`:

```ts
import { sql } from 'drizzle-orm';
import {
  integer,
  pgTable,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { farmaco } from './farmaco.js';
import { principioActivo } from './principio_activo.js';

export const farmacoPA = pgTable(
  'farmaco_pa',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'cascade' }),
    idPrincipioActivo: uuid('id_principio_activo')
      .notNull()
      .references(() => principioActivo.id, { onDelete: 'cascade' }),
    cantidad: integer('cantidad'),
    unidad: varchar('unidad', { length: 20 }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('farmaco_pa_asignacion_activa_idx')
      .on(table.idFarmaco, table.idPrincipioActivo)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
```

`server/src/db/schema/farmaco_ex.ts`: igual que `farmaco_pa.ts` con `idExcipiente → excipiente.id` y una columna `funcion varchar(100)`; índice `farmaco_ex_asignacion_activa_idx`.

`server/src/db/schema/contraindicado_con.ts`:

```ts
import { sql } from 'drizzle-orm';
import { check, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

import { farmaco } from './farmaco.js';

export const contraindicadoCon = pgTable(
  'contraindicado_con',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'cascade' }),
    // El MER declaraba dos columnas `id_farmaco`; la segunda se renombra.
    idFarmacoRelacionado: uuid('id_farmaco_relacionado')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'cascade' }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('contraindicado_con_asignacion_activa_idx')
      .on(table.idFarmaco, table.idFarmacoRelacionado)
      .where(sql`${table.fechaBaja} is null`),
    check(
      'contraindicado_con_distintos_check',
      sql`${table.idFarmaco} <> ${table.idFarmacoRelacionado}`,
    ),
  ],
);
```

> La unique parcial no hace simétrica la relación: si A contraindica B, no implica que B contraindique A. Si el negocio lo exige, agregar el par inverso dentro de la misma transaccion en el service.

`server/src/db/schema/contraindicado_en.ts`: `id`, `idFarmaco → farmaco.id`, `idCondicion → condicion.id` + timestamps, unique parcial `contraindicado_en_asignacion_activa_idx`.

- [ ] **Step 2: Registrar los exports en `index.ts`**

```ts
export * from './condicion.js';
export * from './contraindicado_con.js';
export * from './contraindicado_en.js';
export * from './excipiente.js';
export * from './farmaco.js';
export * from './farmaco_ex.js';
export * from './farmaco_pa.js';
export * from './principio_activo.js';
```

- [ ] **Step 3: Generar, revisar y migrar**

Run: `npm run db:generate` → `0005_*.sql`.
Verificar que el `check` `contraindicado_con_distintos_check` se haya emitido. Si drizzle no lo emite, agregarlo a mano al final del `.sql`.
Run: `npm run db:migrate`.

- [ ] **Step 4: Extender `migrations.test.ts`**

```ts
describe('migración 0005: catálogo de farmacia', () => {
  const migration = readMigration('0005_');

  it('empieza con farmaco, principio_activo y excipiente', () => {
    for (const tabla of ['farmaco', 'principio_activo', 'excipiente']) {
      expect(migration).toContain(`CREATE TABLE "${tabla}"`);
    }
  });

  it.each([
    'farmaco_pa_asignacion_activa_idx',
    'farmaco_ex_asignacion_activa_idx',
    'contraindicado_con_asignacion_activa_idx',
    'contraindicado_en_asignacion_activa_idx',
    'condicion_nombre_activo_idx',
  ])('el índice %s es único y parcial sobre filas activas', (indexName) => {
    const statement = statementWith(migration, indexName);
    expect(statement).toContain('CREATE UNIQUE INDEX');
    expect(statement).toContain('WHERE "fecha_baja" IS NULL');
  });

  it('renombra la segunda FK de contraindicado_con', () => {
    expect(migration).toContain('"id_farmaco_relacionado" uuid NOT NULL');
    expect(migration).not.toContain('"id_farmaco" uuid NOT NULL,\n\t"id_farmaco"');
  });

  it('impide la auto-referencia en contraindicado_con', () => {
    expect(migration.replaceAll('"', '')).toContain(
      'CHECK ((id_farmaco <> id_farmaco_relacionado))',
    );
  });
});
```

- [ ] **Step 5: Documentar el dominio**

Crear los 8 `.sql` en `docs/models/<tabla>/<tabla>.sql` y registrar las FKs en `docs/models/mer.sql`.

---

## Task 4: Schema y migración `0006` — estudios

**Files:**
- Create: `server/src/db/schema/estudio.ts`
- Create: `server/src/db/schema/estado_estudio.ts`
- Create: `server/src/db/schema/estudio_condicion.ts`
- Modify: `server/src/db/schema/index.ts`
- Test: `server/tests/migrations.test.ts`

**Interfaces:**
- Consumes: `paciente.idPersona`, `hospital.id`, `usuario.id`, `condicion.id` (Task 3).
- Produces: `estudio`, `estadoEstudioEnum`, `estadoEstudio`, `estudioCondicion`.

- [ ] **Step 1: Crear los tres archivos**

`server/src/db/schema/estudio.ts`:

```ts
import { pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';
import { paciente } from './paciente.js';

export const estadoEstudioEnum = pgEnum('estado_estudio', [
  'pendiente',
  'en_revision',
  'aceptado',
]);

export const estudio = pgTable('estudio', {
  id: uuid('id').primaryKey().defaultRandom(),
  idPaciente: uuid('id_paciente')
    .notNull()
    .references(() => paciente.idPersona, { onDelete: 'cascade' }),
  // Nullable a proposito: un estudio puede quedar sin hospital asociado.
  idHospital: uuid('id_hospital').references(() => hospital.id, {
    onDelete: 'set null',
  }),
  descripcion: varchar('descripcion', { length: 255 }).notNull(),
  adjuntoUrl: varchar('adjunto_url', { length: 1024 }),
  fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
  fechaAlta: timestamp('fecha_alta', { withTimezone: true })
    .notNull()
    .defaultNow(),
  fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
```

> El enum se declara acá porque `estudio.ts` es el dueño del dominio; `estado_estudio.ts` lo importa. El padre no lo usa: el estado vive en `Estado*`.

`server/src/db/schema/estado_estudio.ts`:

```ts
import { index, pgTable, primaryKey, serial, timestamp, uuid } from 'drizzle-orm/pg-core';

import { estudio } from './estudio.js';
import { usuario } from './usuario.js';

export const estadoEstudio = pgTable(
  'estado_estudio',
  {
    idEstudio: uuid('id_estudio')
      .notNull()
      .references(() => estudio.id, { onDelete: 'cascade' }),
    // Secuencia global por tabla: evita la carrera de MAX(numero)+1 y el orden
    // por numero sigue siendo cronologico dentro de cada estudio.
    numero: serial('numero').notNull(),
    // Nullable: las transiciones automaticas no tienen autor.
    idUsuario: uuid('id_usuario').references(() => usuario.id, {
      onDelete: 'set null',
    }),
    estado: estadoEstudioEnum('estado').notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.idEstudio, table.numero] }),
    index('estado_estudio_estudio_numero_idx').on(table.idEstudio, table.numero),
  ],
);
```

> Falta el import del enum: `import { estudio, estadoEstudioEnum } from './estudio.js';`

`server/src/db/schema/estudio_condicion.ts`: `id` + `idEstudio → estudio.id` cascade + `idCondicion → condicion.id` cascade + timestamps + unique parcial `estudio_condicion_asignacion_activa_idx` sobre `(id_estudio, id_condicion)`.

- [ ] **Step 2: Registrar los exports en `index.ts`**

```ts
export * from './estado_estudio.js';
export * from './estudio.js';
export * from './estudio_condicion.js';
```

- [ ] **Step 3: Generar, revisar y migrar**

Run: `npm run db:generate` → `0006_*.sql`.
Verificar: (a) `CREATE TYPE "estado_estudio" AS ENUM('pendiente','en_revision','aceptado')`; (b) `PRIMARY KEY("id_estudio","numero")`; (c) `"id_hospital" uuid` **sin** `NOT NULL` y con `ON DELETE set null`; (d) `"numero" serial NOT NULL`.
Run: `npm run db:migrate`.

- [ ] **Step 4: Extender `migrations.test.ts`**

```ts
describe('migración 0006: estudios', () => {
  const migration = readMigration('0006_');

  it('crea el enum estado_estudio en snake_case', () => {
    expect(migration).toContain(
      `CREATE TYPE "estado_estudio" AS ENUM('pendiente','en_revision','aceptado')`,
    );
  });

  it('estado_estudio tiene PK compuesta (id_estudio, numero)', () => {
    expect(migration).toContain(
      'CONSTRAINT "estado_estudio_id_estudio_numero_pk" PRIMARY KEY("id_estudio","numero")',
    );
  });

  it('estudio.id_hospital es nullable con ON DELETE set null', () => {
    expect(migration).toContain('"id_hospital" uuid,');
    expect(migration).toContain(
      'ALTER TABLE "estudio" ADD CONSTRAINT "estudio_id_hospital_hospital_id_fk"',
    );
    expect(migration).toContain('ON DELETE set null');
  });

  it('estado_estudio.id_usuario es nullable', () => {
    expect(migration).toContain('"id_usuario" uuid,');
  });

  it('indexa (id_estudio, numero) para leer el estado actual', () => {
    const statement = statementWith(migration, 'estado_estudio_estudio_numero_idx');
    expect(statement).toContain('CREATE INDEX');
    expect(statement).toContain('("id_estudio","numero")');
  });
});
```

- [ ] **Step 5: Documentar el dominio**

Crear `estudio/estudio.sql`, `estado_estudio/estado_estudio.sql`, `estudio_condicion/estudio_condicion.sql` y las FKs en `mer.sql`.

---

## Task 5: Schema y migración `0007` — turnos

**Files:**
- Create: `server/src/db/schema/consultorio.ts`
- Create: `server/src/db/schema/turno.ts`
- Create: `server/src/db/schema/estado_turno.ts`
- Create: `server/src/db/schema/visita.ts`
- Modify: `server/src/db/schema/index.ts`
- Test: `server/tests/migrations.test.ts`

**Interfaces:**
- Consumes: `hospital.id`, `medico.idPersona`, `especialidad.id`, `usuario.id`, `paciente.idPersona` (Tasks 2–3).
- Produces: `consultorio`, `turno`, `estadoTurnoEnum`, `estadoTurno`, `visita`.

- [ ] **Step 1: Crear los cuatro archivos**

`server/src/db/schema/consultorio.ts`:

```ts
import { sql } from 'drizzle-orm';
import { pgTable, timestamp, uniqueIndex, uuid, integer } from 'drizzle-orm/pg-core';

import { hospital } from './hospital.js';

// El numero de consultorio es unico por hospital, no global.
export const consultorio = pgTable(
  'consultorio',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    numero: integer('numero').notNull(),
    idHospital: uuid('id_hospital')
      .notNull()
      .references(() => hospital.id, { onDelete: 'cascade' }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('consultorio_hospital_numero_activo_idx')
      .on(table.idHospital, table.numero)
      .where(sql`${table.fechaBaja} is null`),
  ],
);
```

`server/src/db/schema/turno.ts`:

```ts
import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  pgEnum,
  pgTable,
  time,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { especialidad } from './especialidad.js';
import { hospital } from './hospital.js';
import { medico } from './medico.js';

export const estadoTurnoEnum = pgEnum('estado_turno', [
  'disponible',
  'solicitado',
  'en_espera',
  'en_atencion',
  'atendido',
  'cancelado',
]);

export const turno = pgTable(
  'turno',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idHospital: uuid('id_hospital')
      .notNull()
      .references(() => hospital.id, { onDelete: 'cascade' }),
    idPersona: uuid('id_persona')
      .notNull()
      .references(() => medico.idPersona, { onDelete: 'cascade' }),
    idEspecialidad: uuid('id_especialidad')
      .notNull()
      .references(() => especialidad.id, { onDelete: 'restrict' }),
    fecha: date('fecha').notNull(),
    // Horas del dia, no instantes: se combinan con `fecha`.
    horaInicio: time('hora_inicio').notNull(),
    horaFin: time('hora_fin').notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('turno_hospital_fecha_idx').on(table.idHospital, table.fecha),
    index('turno_medico_fecha_idx').on(table.idPersona, table.fecha),
    index('turno_especialidad_idx').on(table.idEspecialidad),
    check('turno_horas_coherentes_check', sql`${table.horaFin} > ${table.horaInicio}`),
  ],
);
```

`server/src/db/schema/estado_turno.ts`:

```ts
import { index, pgTable, primaryKey, serial, timestamp, uuid } from 'drizzle-orm/pg-core';

import { consultorio } from './consultorio.js';
import { paciente } from './paciente.js';
import { turno, estadoTurnoEnum } from './turno.js';
import { usuario } from './usuario.js';

export const estadoTurno = pgTable(
  'estado_turno',
  {
    idTurno: uuid('id_turno')
      .notNull()
      .references(() => turno.id, { onDelete: 'cascade' }),
    numero: serial('numero').notNull(),
    idUsuario: uuid('id_usuario').references(() => usuario.id, {
      onDelete: 'set null',
    }),
    idPaciente: uuid('id_paciente').references(() => paciente.idPersona, {
      onDelete: 'set null',
    }),
    // El MER declaraba (numero_consultorio, id_hospital); con PK propia en
    // consultorio alcanza una sola columna.
    idConsultorio: uuid('id_consultorio').references(() => consultorio.id, {
      onDelete: 'set null',
    }),
    estado: estadoTurnoEnum('estado').notNull(),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.idTurno, table.numero] }),
    index('estado_turno_turno_numero_idx').on(table.idTurno, table.numero),
  ],
);
```

`server/src/db/schema/visita.ts`:

```ts
import {
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

import { estadoTurno } from './estado_turno.js';
import { paciente } from './paciente.js';

export const visita = pgTable(
  'visita',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idPaciente: uuid('id_paciente')
      .notNull()
      .references(() => paciente.idPersona, { onDelete: 'cascade' }),
    idTurno: uuid('id_turno').notNull(),
    numeroEstadoTurno: integer('numero_estado_turno').notNull(),
    observacion: text('observacion'),
    diagnostico: varchar('diagnostico', { length: 255 }),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // El orden de columnas debe coincidir con la PK de estado_turno
    // (id_turno, numero); Postgres exige un indice unico compatible.
    foreignKey({
      columns: [table.idTurno, table.numeroEstadoTurno],
      foreignColumns: [estadoTurno.idTurno, estadoTurno.numero],
      name: 'visita_estado_turno_fk',
    }).onDelete('cascade'),
    index('visita_paciente_idx').on(table.idPaciente),
  ],
);
```

> `.onDelete()` sobre `foreignKey` está soportado por Drizzle. Si la versión instalada no lo acepta, declarar el `onDelete` dentro del `.sql` generado a mano.

- [ ] **Step 2: Registrar los exports en `index.ts`**

```ts
export * from './consultorio.js';
export * from './estado_turno.js';
export * from './turno.js';
export * from './visita.js';
```

- [ ] **Step 3: Generar, revisar y migrar**

Run: `npm run db:generate` → `0007_*.sql`.
Verificar con atención:
1. `hora_inicio` / `hora_fin` salen como `time` y **no** como `timestamp with time zone`.
2. El enum sale sin acento: `'en_atencion'`.
3. La FK compuesta aparece como `FOREIGN KEY ("id_turno","numero_estado_turno") REFERENCES "estado_turno"("id_turno","numero")`.
4. `CREATE INDEX turno_hospital_fecha_idx ON "turno" ("id_hospital","fecha")`.
5. `CHECK (("hora_fin" > "hora_inicio"))` presente.
6. `ON DELETE restrict` en la FK de `turno.id_especialidad` (no se puede borrar una especialidad con turnos).

Run: `npm run db:migrate`.

- [ ] **Step 4: Extender `migrations.test.ts`**

```ts
describe('migración 0007: turnos', () => {
  const migration = readMigration('0007_');

  it('declara las horas como time, no como timestamp', () => {
    expect(migration).toContain('"hora_inicio" time NOT NULL');
    expect(migration).toContain('"hora_fin" time NOT NULL');
  });

  it('usa en_atencion sin acento', () => {
    expect(migration).toContain("'en_atencion'");
    expect(migration).not.toContain('en_atención');
  });

  it('estado_turno tiene PK compuesta y numero serial', () => {
    expect(migration).toContain(
      'CONSTRAINT "estado_turno_id_turno_numero_pk" PRIMARY KEY("id_turno","numero")',
    );
    expect(migration).toContain('"numero" serial NOT NULL');
  });

  it('la FK compuesta de visita respeta el orden de la PK', () => {
    expect(migration).toContain(
      'FOREIGN KEY ("id_turno","numero_estado_turno") REFERENCES "estado_turno"("id_turno","numero")',
    );
  });

  it('turno.id_hospital es NOT NULL', () => {
    expect(migration).toContain('"id_hospital" uuid NOT NULL');
  });

  it('valida que hora_fin sea posterior a hora_inicio', () => {
    expect(migration.replaceAll('"', '')).toContain(
      'CHECK ((hora_fin > hora_inicio))',
    );
  });

  it('consultorio tiene unicidad parcial por hospital', () => {
    const statement = statementWith(
      migration,
      'consultorio_hospital_numero_activo_idx',
    );
    expect(statement).toContain('CREATE UNIQUE INDEX');
    expect(statement).toContain('("id_hospital","numero")');
    expect(statement).toContain('WHERE "fecha_baja" IS NULL');
  });
});
```

- [ ] **Step 5: Documentar el dominio**

Crear `consultorio/consultorio.sql`, `turno/turno.sql`, `estado_turno/estado_turno.sql`, `visita/visita.sql` y registrar las FKs en `mer.sql`.

---

## Task 6: Schema y migración `0008` — farmacia (stock, recetas, retiros)

**Files:**
- Create: `server/src/db/schema/lote.ts`
- Create: `server/src/db/schema/estado_lote.ts`
- Create: `server/src/db/schema/receta.ts`
- Create: `server/src/db/schema/estado_receta.ts`
- Create: `server/src/db/schema/retiro.ts`
- Modify: `server/src/db/schema/index.ts`
- Test: `server/tests/migrations.test.ts`

**Interfaces:**
- Consumes: `hospital.id`, `farmaco.id` (Task 3), `medico.idPersona` (Task 2), `paciente.idPersona`, `usuario.id`.
- Produces: `lote`, `estadoLoteEnum`, `estadoLote`, `receta`, `estadoRecetaEnum`, `estadoReceta`, `retiro`.

- [ ] **Step 1: Crear los cinco archivos**

`server/src/db/schema/lote.ts`:

```ts
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { farmaco } from './farmaco.js';
import { hospital } from './hospital.js';

export const estadoLoteEnum = pgEnum('estado_lote', [
  'disponible',
  'vencido',
  'defectuoso',
  'descartado',
  'consumido',
]);

export const lote = pgTable(
  'lote',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idHospital: uuid('id_hospital')
      .notNull()
      .references(() => hospital.id, { onDelete: 'cascade' }),
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'restrict' }),
    fechaFabricacion: timestamp('fecha_fabricacion', { withTimezone: true }),
    fechaVencimiento: timestamp('fecha_vencimiento', { withTimezone: true }),
    cantidad: integer('cantidad').notNull(),
    // Se descuenta con cada retiro, siempre dentro de la misma transaccion.
    cantidadDisponible: integer('cantidad_disponible').notNull().default(0),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('lote_hospital_farmaco_idx').on(table.idHospital, table.idFarmaco),
    check(
      'lote_cantidad_coherente_check',
      sql`${table.cantidadDisponible} >= 0 AND ${table.cantidadDisponible} <= ${table.cantidad}`,
    ),
  ],
);
```

`server/src/db/schema/estado_lote.ts`: `idLote → lote.id` cascade, `numero serial`, `idUsuario uuid NULL → usuario.id set null`, `estado estado_lote NOT NULL`, timestamps, PK `(id_lote, numero)`, index `(id_lote, numero)`.

`server/src/db/schema/receta.ts`:

```ts
import { index, pgEnum, pgTable, text, date, timestamp, uuid, varchar, integer } from 'drizzle-orm/pg-core';

import { farmaco } from './farmaco.js';
import { hospital } from './hospital.js';
import { medico } from './medico.js';
import { paciente } from './paciente.js';

export const estadoRecetaEnum = pgEnum('estado_receta', [
  'disponible',
  'consumida',
  'vencida',
]);

// Una receta es la prescripcion de un farmaco. Si el medico indica dos
// farmacos se generan dos recetas.
export const receta = pgTable(
  'receta',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idPaciente: uuid('id_paciente')
      .notNull()
      .references(() => paciente.idPersona, { onDelete: 'cascade' }),
    // Referencia medico.id_persona; el nombre de columna sigue la FK.
    idPersona: uuid('id_persona')
      .notNull()
      .references(() => medico.idPersona, { onDelete: 'restrict' }),
    idFarmaco: uuid('id_farmaco')
      .notNull()
      .references(() => farmaco.id, { onDelete: 'restrict' }),
    idHospital: uuid('id_hospital')
      .notNull()
      .references(() => hospital.id, { onDelete: 'cascade' }),
    unidades: integer('unidades'),
    dosis: varchar('dosis', { length: 100 }),
    descripcion: text('descripcion'),
    fechaVencimiento: date('fecha_vencimiento'),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('receta_paciente_idx').on(table.idPaciente),
    index('receta_hospital_farmaco_idx').on(table.idHospital, table.idFarmaco),
  ],
);
```

`server/src/db/schema/estado_receta.ts`: `idReceta → receta.id` cascade, `numero serial`, `idUsuario uuid NULL → usuario.id set null`, `estado estado_receta NOT NULL`, timestamps, PK `(id_receta, numero)`, index `(id_receta, numero)`.

`server/src/db/schema/retiro.ts`:

```ts
import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

import { estadoReceta } from './estado_receta.js';
import { lote } from './lote.js';

// Retiro de unidades de un lote. Referencia el estado de receta que el mismo
// retiro origino, para poder recuperar la receta utilizada.
export const retiro = pgTable(
  'retiro',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idLote: uuid('id_lote').references(() => lote.id, { onDelete: 'cascade' }),
    idReceta: uuid('id_receta'),
    numeroEstadoReceta: integer('numero_estado_receta'),
    cantidad: integer('cantidad').notNull(),
    fechaRetiro: date('fecha_retiro').notNull(),
    observacion: text('observacion'),
    fechaBaja: timestamp('fecha_baja', { withTimezone: true }),
    fechaAlta: timestamp('fecha_alta', { withTimezone: true })
      .notNull()
      .defaultNow(),
    fechaActualizacion: timestamp('fecha_actualizacion', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      columns: [table.idReceta, table.numeroEstadoReceta],
      foreignColumns: [estadoReceta.idReceta, estadoReceta.numero],
      name: 'retiro_estado_receta_fk',
    }).onDelete('set null'),
    // MATCH SIMPLE no valida la FK si alguna columna es NULL: sin este check
    // (5, NULL) pasaria inadvertido.
    check(
      'retiro_estado_receta_paridad_check',
      sql`(${table.idReceta} IS NULL) = (${table.numeroEstadoReceta} IS NULL)`,
    ),
    check('retiro_cantidad_positiva_check', sql`${table.cantidad} > 0`),
    index('retiro_lote_idx').on(table.idLote),
  ],
);
```

> `ON DELETE set null` en la FK compuesta no es válido en Postgres para columnas `NOT NULL`; como ambas son nullable, no aplica. Si `db:generate` rechaza el `onDelete` combinado con columnas nullable, usar `onDelete: 'restrict'` y documentar que el borrado físico de `estado_receta` no está permitido (los estados son historial).

- [ ] **Step 2: Registrar los exports en `index.ts`**

```ts
export * from './estado_lote.js';
export * from './estado_receta.js';
export * from './lote.js';
export * from './receta.js';
export * from './retiro.js';
```

- [ ] **Step 3: Generar, revisar y migrar**

Run: `npm run db:generate` → `0008_*.sql`.
Verificar: (a) los tres enums con los valores correctos y `vencido` en `estado_lote`; (b) `estado_lote` y `estado_receta` con PK compuesta y `numero serial`; (c) los tres `check` de `retiro` y el de `lote`; (d) `cantidad_disponible` con `DEFAULT 0`; (e) `receta.id_persona` `NOT NULL` con FK a `medico`.
Run: `npm run db:migrate`.

- [ ] **Step 4: Extender `migrations.test.ts`**

```ts
describe('migración 0008: farmacia', () => {
  const migration = readMigration('0008_');

  it('crea los tres enums con los valores acordados', () => {
    expect(migration).toContain(
      `CREATE TYPE "estado_lote" AS ENUM('disponible','vencido','defectuoso','descartado','consumido')`,
    );
    expect(migration).toContain(
      `CREATE TYPE "estado_receta" AS ENUM('disponible','consumida','vencida')`,
    );
  });

  it.each([
    'estado_lote_id_lote_numero_pk',
    'estado_receta_id_receta_numero_pk',
  ])('usa PK compuesta en %s', (constraint) => {
    expect(migration).toContain(constraint);
  });

  it('lote valida la coherencia de cantidades', () => {
    expect(migration.replaceAll('"', '')).toContain(
      'CHECK ((cantidad_disponible >= 0) AND (cantidad_disponible <= cantidad))',
    );
  });

  it('retiro exige paridad de nulos en la FK a estado_receta', () => {
    expect(migration.replaceAll('"', '')).toContain(
      'CHECK (((id_receta IS NULL)) = ((numero_estado_receta IS NULL)))',
    );
  });

  it('retiro valida cantidad positiva', () => {
    expect(migration.replaceAll('"', '')).toContain('CHECK ((cantidad > 0))');
  });

  it('receta.id_hospital es NOT NULL y receta.id_persona referencia medico', () => {
    expect(migration).toContain(
      'ALTER TABLE "receta" ADD CONSTRAINT "receta_id_hospital_hospital_id_fk"',
    );
    expect(migration).toContain(
      'ALTER TABLE "receta" ADD CONSTRAINT "receta_id_persona_medico_id_persona_fk"',
    );
  });
});
```

- [ ] **Step 5: Documentar el dominio**

Crear `lote/lote.sql`, `estado_lote/estado_lote.sql`, `receta/receta.sql`, `estado_receta/estado_receta.sql`, `retiro/retiro.sql` y registrar las FKs en `mer.sql`.

---

## Task 7: Authz compartida por hospital

**Files:**
- Create: `server/src/lib/auth-context.ts`
- Modify: `server/src/middleware/authorize.ts`
- Test: `server/tests/authorize-middleware.test.ts`

**Interfaces:**
- Consumes: `res.locals.auth` (`{ usuarioId }`), `UsuarioRolRepository.listarAsignacionesActivas`, `paciente` (para resolver el `id_persona` de un usuario `PACIENTE`).
- Produces:
  - `type ActorHospital = { usuarioId: string; idPersona: string | null; roles: RolNombre[]; idHospitalActivo: string | null }`
  - `createRequireActor(usuarioRolRepository, usuarioRepository, personaRepository, pacienteRepository)(opciones): RequestHandler`
  - Escribe `res.locals.actor: ActorHospital`.
  - Soporta `rolGlobal?: RolNombre[]`, `roles?: RolNombre[]`, `hospitalIdParam?: string`.

> Necesario porque un mismo request puede requerir: (a) un rol global de `SUPER_ADMIN`, (b) un rol de cualquier hospital, (c) que el recurso pertenezca al hospital del `path`, y (d) que si el actor es `PACIENTE` su alcance se restrinja a su propio `id_persona`. Los middlewares actuales resuelven (a), (b) y (c) por separado y ninguno conoce el `id_persona` del actor.

- [ ] **Step 1: Escribir el test que falla**

```ts
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createRequireActor } from '../src/middleware/authorize.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

function deps(overrides: {
  roles?: { rolNombre: string; idHospital: string | null }[];
  idPersona?: string | null;
  rolPaciente?: boolean;
} = {}) {
  const usuarioRol = {
    listarAsignacionesActivas: vi.fn().mockResolvedValue(overrides.roles ?? []),
  } as unknown as UsuarioRolRepository;
  const usuario = {
    buscarActivoPorId: vi.fn().mockResolvedValue({
      id: 'u1',
      idPersona: overrides.idPersona ?? null,
    }),
  };
  const persona = {};
  const paciente = {
    buscarPorUsuario: vi
      .fn()
      .mockResolvedValue(
        overrides.rolPaciente && overrides.idPersona
          ? { idPersona: overrides.idPersona }
          : undefined,
      ),
  };
  return { usuarioRol, usuario, persona, paciente };
}

function appWith(actor: ReturnType<typeof createRequireActor>, hospitalId?: string) {
  const app = express();
  app.get(
    '/x/:hospitalId',
    (req, res, next) => {
      res.locals.auth = { usuarioId: 'u1' };
      next();
    },
    actor,
    (_req, res) => {
      res.json(res.locals.actor);
    },
  );
  return app;
}

describe('createRequireActor', () => {
  it('expone el actor con su idPersona y hospital activo', async () => {
    const d = deps({
      roles: [{ rolNombre: 'MEDICO', idHospital: 'h1' }],
      idPersona: 'p9',
    });
    const actor = createRequireActor({
      usuarioRolRepository: d.usuarioRol,
      usuarioRepository: d.usuario as never,
      personaRepository: d.persona as never,
      pacienteRepository: d.paciente as never,
    })({ roles: ['MEDICO'], hospitalIdParam: 'hospitalId' });

    const res = await request(appWith(actor)).get('/x/h1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      usuarioId: 'u1',
      idPersona: 'p9',
      roles: ['MEDICO'],
      idHospitalActivo: 'h1',
    });
  });

  it('rechaza 403 si el actor no tiene el rol requerido', async () => {
    const d = deps({ roles: [{ rolNombre: 'PACIENTE', idHospital: null }] });
    const actor = createRequireActor({
      usuarioRolRepository: d.usuarioRol,
      usuarioRepository: d.usuario as never,
      personaRepository: d.persona as never,
      pacienteRepository: d.paciente as never,
    })({ roles: ['MEDICO'] });

    const res = await request(appWith(actor)).get('/x/h1');
    expect(res.status).toBe(403);
  });

  it('rechaza 403 si el hospital del path no esta asignado', async () => {
    const d = deps({ roles: [{ rolNombre: 'MEDICO', idHospital: 'h1' }] });
    const actor = createRequireActor({
      usuarioRolRepository: d.usuarioRol,
      usuarioRepository: d.usuario as never,
      personaRepository: d.persona as never,
      pacienteRepository: d.paciente as never,
    })({ roles: ['MEDICO'], hospitalIdParam: 'hospitalId' });

    const res = await request(appWith(actor)).get('/x/h2');
    expect(res.status).toBe(403);
  });
});
```

- [ ] **Step 2: Correr y verificar que falla**

Run: `npm test -- authorize-middleware`
Expected: FAIL — `createRequireActor is not a function`.

- [ ] **Step 3: Implementar**

Agregar en `server/src/lib/auth-context.ts` el tipo `ActorHospital` y en `server/src/middleware/authorize.ts`:

```ts
export type ActorOpciones = {
  rolGlobal?: string[];
  roles?: string[];
  hospitalIdParam?: string;
};

export type Actor = {
  usuarioId: string;
  idPersona: string | null;
  roles: string[];
  idHospitalActivo: string | null;
};

export function createRequireActor(
  usuarioRolRepository: Pick<
    UsuarioRolRepository,
    'listarAsignacionesActivas'
  >,
  usuarioRepository: Pick<UsuarioRepository, 'buscarActivoPorId'>,
  pacienteRepository: Pick<PacienteRepository, 'buscarPorUsuario'>,
) {
  return ({ rolGlobal = [], roles = [], hospitalIdParam }: ActorOpciones): RequestHandler => {
    return async (req, res, next) => {
      const usuarioId = authUsuarioId(res);
      if (!usuarioId) {
        next(forbidden());
        return;
      }

      const asignaciones =
        await usuarioRolRepository.listarAsignacionesActivas(usuarioId);
      const nombres = asignaciones.map((a) => a.rolNombre);

      if (rolGlobal.length > 0) {
        const esGlobal = asignaciones.some(
          (a) => a.idHospital === null && rolGlobal.includes(a.rolNombre),
        );
        if (!esGlobal) {
          next(forbidden());
          return;
        }
      }

      if (roles.length > 0 && !roles.some((rol) => nombres.includes(rol))) {
        next(forbidden());
        return;
      }

      let idHospitalActivo: string | null = null;
      if (hospitalIdParam) {
        const hospitalId = req.params[hospitalIdParam];
        if (!hospitalId) {
          next(forbidden());
          return;
        }
        const tieneAcceso = asignaciones.some(
          (a) => a.idHospital === hospitalId,
        );
        if (!tieneAcceso) {
          next(forbidden());
          return;
        }
        idHospitalActivo = hospitalId;
      } else {
        idHospitalActivo = asignaciones.find((a) => a.idHospital !== null)
          ?.idHospital ?? null;
      }

      const usuario = await usuarioRepository.buscarActivoPorId(usuarioId);
      res.locals.actor = {
        usuarioId,
        idPersona: usuario?.idPersona ?? null,
        roles: nombres,
        idHospitalActivo,
      };
      next();
    };
  };
}
```

- [ ] **Step 4: Agregar `buscarPorUsuario` al repositorio de paciente**

`server/src/modules/paciente/paciente.repository.ts`:

```ts
export interface PacienteRepository {
  crear(input: CreatePacienteInput): Promise<{ personaId: string }>;
  buscarPorUsuario(idUsuario: string): Promise<{ idPersona: string } | undefined>;
}

// En la implementación:
buscarPorUsuario(idUsuario) {
  return executor
    .select({ idPersona: paciente.idPersona })
    .from(paciente)
    .innerJoin(usuario, eq(usuario.idPersona, paciente.idPersona))
    .where(and(eq(usuario.id, idUsuario), isNull(paciente.fechaBaja)));
},
```

> Requiere `innerJoin` de `usuario`; agregar los imports `and`, `eq`, `isNull` de `drizzle-orm` y `usuario` del schema.

- [ ] **Step 5: Correr y verificar que pasa**

Run: `npm test -- authorize-middleware` → PASS (3 tests nuevos, sin regresiones en los existentes).
Run: `npm run typecheck`.

---

## Task 8: Módulo `profesional`

**Files:**
- Create: `server/src/modules/profesional/profesional.schemas.ts`
- Create: `server/src/modules/profesional/profesional.repository.ts`
- Create: `server/src/modules/profesional/profesional.service.ts`
- Create: `server/src/modules/profesional/profesional.controller.ts`
- Create: `server/src/modules/profesional/profesional.routes.ts`
- Create: `server/src/modules/profesional/profesional.dependencies.ts`
- Modify: `server/src/app.ts`
- Test: `server/tests/profesional-service.test.ts`
- Test: `server/tests/profesional-routes.test.ts`

**Interfaces:**
- Consumes: `createRequireActor` (Task 7), `ROLES.SUPER_ADMIN | ROLES.HOSPITAL_ADMIN`.
- Produces:
  - `ProfesionalRepository`: `buscarPorIdPersona`, `listar({ specialtyId, soloActivos, limit, offset })`, `crearProfesional`, `asignarEspecialidad`, `listarEspecialidades`, `crearEspecialidad`.
  - `ProfesionalService`: `listar`, `registrarMedico`, `registrarEnfermero`, `registrarFarmaceuta`, `asignarEspecialidad`, `listarEspecialidades`.
  - Rutas: `GET /profesionales`, `POST /profesionales/medicos`, `POST /profesionales/enfermeros`, `POST /profesionales/farmaceutas`, `POST /profesionales/:idPersona/especialidades`, `GET /especialidades`, `POST /especialidades`.

- [ ] **Step 1: Schemas Zod**

```ts
import { z } from 'zod';

export const profesionalIdParamsSchema = z.object({ idPersona: z.uuid() });

export const listarProfesionalesQuerySchema = z.object({
  idEspecialidad: z.uuid().optional(),
  soloActivos: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value !== 'false'),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const registrarMedicoBodySchema = z.object({
  idPersona: z.uuid(),
  numeroMatricula: z
    .string({ message: 'Ingresa el numero de matricula.' })
    .trim()
    .min(1, { message: 'Ingresa el numero de matricula.' })
    .max(20, { message: 'Maximo 20 caracteres.' }),
  idEspecialidades: z.array(z.uuid()).default([]),
});

export const registrarEnfermeroBodySchema = registrarMedicoBodySchema;
export const registrarFarmaceutaBodySchema = registrarMedicoBodySchema;

export const asignarEspecialidadBodySchema = z.object({
  idEspecialidad: z.uuid(),
});

export const crearEspecialidadBodySchema = z.object({
  nombre: z
    .string({ message: 'Ingresa el nombre de la especialidad.' })
    .trim()
    .min(1, { message: 'Ingresa el nombre de la especialidad.' })
    .max(100, { message: 'Maximo 100 caracteres.' }),
  descripcion: z.string().trim().max(255).optional(),
});

export type ListarProfesionalesQuery = z.infer<typeof listarProfesionalesQuerySchema>;
export type RegistrarMedicoBody = z.infer<typeof registrarMedicoBodySchema>;
export type CrearEspecialidadBody = z.infer<typeof crearEspecialidadBodySchema>;
```

- [ ] **Step 2: Repositorio**

```ts
import { and, asc, count, eq, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  especialidad,
  medico,
  medicoEspecialidad,
  profesional,
} from '../../db/schema/index.js';

export type ProfesionalListado = {
  idPersona: string;
  nombre: string;
  apellido: string;
  especialidadIds: string[];
};

export type RegistrarProfesionalInput = {
  idPersona: string;
  numeroMatricula: string;
  idEspecialidades?: string[];
};

export interface ProfesionalRepository {
  listar(input: {
    idEspecialidad?: string;
    soloActivos: boolean;
    limit: number;
    offset: number;
  }): Promise<{ filas: ProfesionalListado[]; total: number }>;
  asignarEspecialidad(input: {
    idPersona: string;
    idEspecialidad: string;
  }): Promise<void>;
  listarEspecialidades(): Promise<{ id: string; nombre: string }[]>;
  crearEspecialidad(input: {
    nombre: string;
    descripcion?: string | null;
  }): Promise<{ id: string }>;
  yaEsProfesional(idPersona: string): Promise<boolean>;
}
```

La implementación usa `withTransaction` para `registrarMedico` / `registrarEnfermero` / `registrarFarmaceuta`: `INSERT profesional` (si no existe) → `INSERT <subtipo>` → `INSERT medico_especialidad` por cada especialidad.

- [ ] **Step 3: Servicio**

Expone `registrarMedico`, `registrarEnfermero` y `registrarFarmaceuta` delegando en un helper privado `registrarSubtipo(subtipo, input)`. Reglas:
- Si `yaEsProfesional(idPersona)` es `false`, insertar primero en `profesional` dentro de la misma transacción.
- Traducir la violación de `medico_numero_matricula_activo_idx` a `AppError(409, 'MATRICULA_DUPLICADA', ...)`.
- Traducir la violación de FK de `medico.id_persona → profesional.id_persona` a `AppError(400, 'PERSONA_INVALIDA', ...)`.
- `asignarEspecialidad` hace upsert lógico: si existe la fila con `fecha_baja`, la reactiva; si no existe, la inserta.

- [ ] **Step 4: Controller, routes, dependencies**

```ts
// profesional.controller.ts
import type { Request, Response } from 'express';

import type { ListarProfesionalesQuery, RegistrarMedicoBody } from './profesional.schemas.js';
import type { ProfesionalService } from './profesional.service.js';

export function createProfesionalController(service: ProfesionalService) {
  return {
    async listar(_req: Request, res: Response): Promise<void> {
      const query = res.locals.query as ListarProfesionalesQuery;
      const resultado = await service.listar({
        idEspecialidad: query.idEspecialidad,
        soloActivos: query.soloActivos,
        limit: query.porPagina,
        offset: (query.pagina - 1) * query.porPagina,
      });
      res.json(resultado);
    },

    async registrarMedico(_req: Request, res: Response): Promise<void> {
      const body = res.locals.body as RegistrarMedicoBody;
      const resultado = await service.registrarMedico(body);
      res.status(201).json(resultado);
    },
  };
}
```

```ts
// profesional.routes.ts
import { Router, type RequestHandler } from 'express';

import { validateBody, validateParams, validateQuery } from '../../middleware/validate.js';
import { createProfesionalController } from './profesional.controller.js';
import {
  asignarEspecialidadBodySchema,
  crearEspecialidadBodySchema,
  listarProfesionalesQuerySchema,
  profesionalIdParamsSchema,
  registrarEnfermeroBodySchema,
  registrarFarmaceutaBodySchema,
  registrarMedicoBodySchema,
} from './profesional.schemas.js';
import type { ProfesionalService } from './profesional.service.js';

export function createProfesionalRouter(
  service: ProfesionalService,
  authenticate: RequestHandler,
  requireActor: RequestHandler,
): Router {
  const controller = createProfesionalController(service);
  const router = Router();

  router.get(
    '/profesionales',
    authenticate,
    requireActor,
    validateQuery(listarProfesionalesQuerySchema),
    controller.listar,
  );
  router.post(
    '/profesionales/medicos',
    authenticate,
    requireActor,
    validateBody(registrarMedicoBodySchema),
    controller.registrarMedico,
  );
  router.post(
    '/profesionales/enfermeros',
    authenticate,
    requireActor,
    validateBody(registrarEnfermeroBodySchema),
    controller.registrarEnfermero,
  );
  router.post(
    '/profesionales/farmaceutas',
    authenticate,
    requireActor,
    validateBody(registrarFarmaceutaBodySchema),
    controller.registrarFarmaceuta,
  );
  router.post(
    '/profesionales/:idPersona/especialidades',
    authenticate,
    requireActor,
    validateParams(profesionalIdParamsSchema),
    validateBody(asignarEspecialidadBodySchema),
    controller.asignarEspecialidad,
  );
  router.get('/especialidades', authenticate, controller.listarEspecialidades);
  router.post(
    '/especialidades',
    authenticate,
    requireActor,
    validateBody(crearEspecialidadBodySchema),
    controller.crearEspecialidad,
  );

  return router;
}
```

- [ ] **Step 5: Wiring en `app.ts`**

```ts
import {
  profesionalRequireActor as defaultProfesionalRequireActor,
  profesionalService as defaultProfesionalService,
} from './modules/profesional/profesional.dependencies.js';
import { createProfesionalRouter } from './modules/profesional/profesional.routes.js';
import type { ProfesionalService } from './modules/profesional/profesional.service.js';

export type AppDependencies = {
  // … existentes
  profesionalService?: ProfesionalService;
  profesionalRequireActor?: RequestHandler;
};

// … en createApp
app.use(
  '/',
  createProfesionalRouter(profesionalService, authenticate, profesionalRequireActor),
);
```

- [ ] **Step 6: Tests**

`profesional-service.test.ts` con fakes de `ProfesionalRepository`: (a) registra médico creando `profesional` primero; (b) no reinserta `profesional` si ya existe; (c) traduce violación de matrícula a 409; (d) asignar especialidad reactiva una baja lógica.

`profesional-routes.test.ts` con `createApp({ profesionalService, authenticate: pass, profesionalRequireActor: pass })`: (a) 200 con `pagina`/`porPagina` por defecto; (b) 400 si `pagina=abc`; (c) 400 si `numeroMatricula` vacío; (d) 403 sin `HOSPITAL_ADMIN`.

Run: `npm test -- profesional` → PASS.

---

## Task 9: Módulo `estudio`

**Files:**
- Create: `server/src/modules/estudio/estudio.schemas.ts`
- Create: `server/src/modules/estudio/estudio.repository.ts`
- Create: `server/src/modules/estudio/estudio.service.ts`
- Create: `server/src/modules/estudio/estudio.controller.ts`
- Create: `server/src/modules/estudio/estudio.routes.ts`
- Create: `server/src/modules/estudio/estudio.dependencies.ts`
- Modify: `server/src/app.ts`
- Test: `server/tests/estudio-service.test.ts`
- Test: `server/tests/estudio-routes.test.ts`

**Interfaces:**
- Consumes: `createRequireActor`, `estudio`, `estadoEstudio`, `estadoEstudioEnum`, `estudioCondicion`, `persona`.
- Produces:
  - `EstudioRepository`: `listar({ idPaciente, idHospital, limit, offset })`, `crear(input)`, `registrarEstado(input)`, `obtenerEstadoActual(idEstudio)`, `listarCondiciones`, `asociarCondicion`.
  - `EstudioService`: `listar`, `crear`, `registrarEstado`, `obtenerEstadoActual`, `listarCondiciones`.
  - Rutas: `GET /estudios`, `POST /estudios`, `POST /estudios/:id/estados`, `GET /estudios/:id/estado`, `GET /condiciones`.

- [ ] **Step 1: Schemas Zod**

```ts
import { z } from 'zod';

export const estudioIdParamsSchema = z.object({ id: z.uuid() });

export const listarEstudiosQuerySchema = z.object({
  idPaciente: z.uuid().optional(),
  idHospital: z.uuid().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const crearEstudioBodySchema = z.object({
  idPaciente: z.uuid(),
  idHospital: z.uuid().nullish(),
  descripcion: z
    .string({ message: 'Ingresa la descripcion del estudio.' })
    .trim()
    .min(1, { message: 'Ingresa la descripcion del estudio.' })
    .max(255, { message: 'Maximo 255 caracteres.' }),
  adjuntoUrl: z.url({ message: 'Ingresa una URL valida.' }).max(1024).nullish(),
  idCondiciones: z.array(z.uuid()).default([]),
});

export const registrarEstadoEstudioBodySchema = z.object({
  estado: z.enum(['pendiente', 'en_revision', 'aceptado']),
});

export type ListarEstudiosQuery = z.infer<typeof listarEstudiosQuerySchema>;
export type CrearEstudioBody = z.infer<typeof crearEstudioBodySchema>;
```

- [ ] **Step 2: Repositorio**

```ts
import { and, count, desc, eq, isNull } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import { estadoEstudio, estudio } from '../../db/schema/index.js';

export type EstadoEstudioActual = {
  numero: number;
  estado: 'pendiente' | 'en_revision' | 'aceptado';
  idUsuario: string | null;
  fecha: Date;
};

export interface EstudioRepository {
  listar(input: {
    idPaciente?: string;
    idHospital?: string;
    limit: number;
    offset: number;
  }): Promise<{ filas: EstudioFila[]; total: number }>;
  crear(input: {
    idPaciente: string;
    idHospital: string | null;
    descripcion: string;
    adjuntoUrl: string | null;
  }): Promise<{ id: string }>;
  registrarEstado(input: {
    idEstudio: string;
    idUsuario: string | null;
    estado: 'pendiente' | 'en_revision' | 'aceptado';
  }): Promise<{ numero: number }>;
  obtenerEstadoActual(idEstudio: string): Promise<EstadoEstudioActual | undefined>;
}
```

`obtenerEstadoActual` se implementa con `orderBy(desc(estadoEstudio.numero)).limit(1)` filtrando `fecha_baja is null`.

- [ ] **Step 3: Servicio**

```ts
export const ESTADO_INICIAL_ESTUDIO = 'pendiente' as const;

export interface EstudioService {
  crear(input: CrearEstudioBody & { idHospitalActivo: string | null }): Promise<{ id: string }>;
  registrarEstado(input: { idEstudio: string; estado: EstadoEstudio; idUsuario: string }): Promise<EstadoEstudioActual>;
  obtenerEstadoActual(idEstudio: string): Promise<EstadoEstudioActual>;
}
```

Reglas:
- `crear` envuelve `INSERT estudio` + `INSERT estado_estudio (estado = 'pendiente')` en `withTransaction`. Si el segundo insert falla, no queda estudio huérfano.
- `crear` fuerza `idHospital` al hospital del actor si el actor es `HOSPITAL_ADMIN`; un `SUPER_ADMIN` puede dejar `null`.
- `registrarEstado` valida la transición permitida (`pendiente → en_revision → aceptado`, `cancelable` solo desde `pendiente`/`en_revision`); transición inválida → `AppError(409, 'TRANSICION_INVALIDA', ...)`.
- `listar` con actor `PACIENTE` fuerza `idPaciente` al `idPersona` del actor e ignora cualquier `idPaciente` del query.

- [ ] **Step 4: Controller, routes, dependencies**

Mismo esqueleto que Task 8. Dependencias:

```ts
import { db } from '../../db.js';
import { createRequireActor } from '../../middleware/authorize.js';
import { createPacienteRepository } from '../paciente/paciente.repository.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRepository } from '../usuario/usuario.repository.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createEstudioRepository } from './estudio.repository.js';
import { createEstudioService } from './estudio.service.js';

export const estudioService = createEstudioService({
  repository: createEstudioRepository(db),
});

export const estudioRequireActor = createRequireActor(
  createUsuarioRolRepository(db),
  createUsuarioRepository(db),
  createPacienteRepository(db),
)({ roles: [ROLES.MEDICO, ROLES.ENFERMERO, ROLES.RECEPCIONISTA, ROLES.HOSPITAL_ADMIN, ROLES.SUPER_ADMIN] });
```

- [ ] **Step 5: Tests**

`estudio-service.test.ts`: (a) `crear` inserta estado inicial `pendiente`; (b) si el insert del estado falla, la transacción revierte el estudio (usar un executor fake que registre el orden de llamadas); (c) `registrarEstado` rechaza `aceptado → pendiente` con 409; (d) `obtenerEstadoActual` devuelve el de mayor `numero`; (e) un `PACIENTE` no puede listar estudios de otro paciente.

`estudio-routes.test.ts`: 200 / 400 (`?pagina=abc`) / 400 (`descripcion` vacía) / 403.

Run: `npm test -- estudio` → PASS.

---

## Task 10: Módulo `turno`

**Files:**
- Create: `server/src/modules/turno/turno.schemas.ts`
- Create: `server/src/modules/turno/turno.repository.ts`
- Create: `server/src/modules/turno/turno.service.ts`
- Create: `server/src/modules/turno/turno.controller.ts`
- Create: `server/src/modules/turno/turno.routes.ts`
- Create: `server/src/modules/turno/turno.dependencies.ts`
- Modify: `server/src/app.ts`
- Test: `server/tests/turno-service.test.ts`
- Test: `server/tests/turno-routes.test.ts`

**Interfaces:**
- Consumes: `createRequireActor`, `consultorio`, `turno`, `estadoTurno`, `estadoTurnoEnum`, `visita`, `ROLES`.
- Produces:
  - `TurnoRepository`: `listar({ idHospital, fecha, idPersona, idEspecialidad, limit, offset })`, `crear(input)`, `registrarEstado(input)`, `obtenerEstadoActual(idTurno)`, `listarConsultorios(idHospital)`, `crearConsulta(input)`, `registrarVisita(input)`.
  - `TurnoService`: `listar`, `crear`, `registrarEstado`, `obtenerEstadoActual`, `listarConsultorios`, `crearConsultorio`, `registrarVisita`.
  - Rutas: `GET /turnos`, `POST /turnos`, `POST /turnos/:id/estados`, `GET /turnos/:id/estado`, `POST /turnos/:id/visitas`, `GET/POST /consultorios`.

- [ ] **Step 1: Schemas Zod**

```ts
import { z } from 'zod';

const HORA = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

export const turnoIdParamsSchema = z.object({ id: z.uuid() });

export const listarTurnosQuerySchema = z.object({
  hospitalId: z.uuid(),
  fecha: z
    .string({ message: 'Ingresa la fecha.' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha debe tener formato AAAA-MM-DD.' }),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(50),
});

export const crearTurnoBodySchema = z
  .object({
    idPersona: z.uuid(),
    idEspecialidad: z.uuid(),
    fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    horaInicio: z.string().regex(HORA, { message: 'Hora invalida.' }),
    horaFin: z.string().regex(HORA, { message: 'Hora invalida.' }),
  })
  .refine((data) => data.horaFin > data.horaInicio, {
    message: 'La hora de fin debe ser posterior a la de inicio.',
    path: ['horaFin'],
  });

export const registrarEstadoTurnoBodySchema = z.object({
  estado: z.enum([
    'disponible',
    'solicitado',
    'en_espera',
    'en_atencion',
    'atendido',
    'cancelado',
  ]),
  idPaciente: z.uuid().nullish(),
  idConsultorio: z.uuid().nullish(),
});

export const crearConsultorioBodySchema = z.object({
  numero: z.coerce.number().int().min(1),
});

export const registrarVisitaBodySchema = z.object({
  numeroEstadoTurno: z.coerce.number().int().min(1),
  observacion: z.string().trim().max(2000).nullish(),
  diagnostico: z.string().trim().max(255).nullish(),
});

export type CrearTurnoBody = z.infer<typeof crearTurnoBodySchema>;
export type RegistrarEstadoTurnoBody = z.infer<typeof registrarEstadoTurnoBodySchema>;
```

> La `.refine` de horas replica el `check` de la base: la validación temprana devuelve 400 con mensaje de negocio en vez de un 500 por violación de constraint.

- [ ] **Step 2: Repositorio**

```ts
import { and, asc, count, desc, eq, gt, gte, isNull, lt, lte } from 'drizzle-orm';

import type { Executor } from '../../db.js';
import {
  consultorio,
  estadoTurno,
  persona,
  turno,
  visita,
} from '../../db/schema/index.js';

export type TurnoListado = {
  id: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  idPersona: string;
  idEspecialidad: string;
  estado: EstadoTurnoActual['estado'];
  idPaciente: string | null;
  idConsultorio: string | null;
};

export type EstadoTurnoActual = {
  numero: number;
  estado:
    | 'disponible'
    | 'solicitado'
    | 'en_espera'
    | 'en_atencion'
    | 'atendido'
    | 'cancelado';
  idUsuario: string | null;
  idPaciente: string | null;
  idConsultorio: string | null;
  fecha: Date;
};

export interface TurnoRepository {
  listar(input: {
    idHospital: string;
    fecha: string;
    idPersona?: string;
    idEspecialidad?: string;
    limit: number;
    offset: number;
  }): Promise<{ filas: TurnoListado[]; total: number }>;
  crear(input: {
    idHospital: string;
    idPersona: string;
    idEspecialidad: string;
    fecha: string;
    horaInicio: string;
    horaFin: string;
  }): Promise<{ id: string }>;
  registrarEstado(input: {
    idTurno: string;
    idUsuario: string | null;
    idPaciente: string | null;
    idConsultorio: string | null;
    estado: EstadoTurnoActual['estado'];
  }): Promise<{ numero: number }>;
  obtenerEstadoActual(idTurno: string): Promise<EstadoTurnoActual | undefined>;
  registrarVisita(input: {
    idPaciente: string;
    idTurno: string;
    numeroEstadoTurno: number;
    observacion: string | null;
    diagnostico: string | null;
  }): Promise<{ id: string }>;
}
```

`listar` resuelve el estado actual con un `LEFT JOIN LATERAL` sobre `estado_turno` filtrado por `fecha_baja is null` ordenado por `numero desc limit 1`, para no traer N+1.

- [ ] **Step 3: Servicio**

```ts
export const ESTADO_INICIAL_TURNO = 'disponible' as const;

const TRANSICIONES: Record<EstadoTurno, EstadoTurno[]> = {
  disponible: ['solicitado', 'cancelado'],
  solicitado: ['en_espera', 'cancelado'],
  en_espera: ['en_atencion', 'cancelado'],
  en_atencion: ['atendido'],
  atendido: [],
  cancelado: [],
};
```

Reglas:
- `crear` envuelve `INSERT turno` + `INSERT estado_turno (estado = 'disponible', id_usuario = actor)` en `withTransaction`.
- `registrarEstado` valida contra `TRANSICIONES` usando `obtenerEstadoActual`; inválida → `AppError(409, 'TRANSICION_INVALIDA', ...)`.
- `registrarEstado` a `atendido` exige `idConsultorio`; inválido → `AppError(400, 'CONSULTORIO_REQUERIDO', ...)`.
- `registrarEstado` a `solicitado` exige `idPaciente` y valida que el turno sea del hospital del actor.
- `registrarVisita` solo se permite si el estado referenciado por `(idTurno, numeroEstadoTurno)` es `atendido`; si no → `AppError(409, 'VISITA_NO_ATENDIDA', ...)`. Verifica además que el `idPaciente` de la visita coincida con el `idPaciente` del estado.
- Detección de superposición de turnos para el mismo médico: consultar `turno` del mismo `id_persona` y `fecha` con `hora_inicio < :nuevoFin AND hora_fin > :nuevoInicio`; si hay coincidencia → `AppError(409, 'TURNO_SUPERPUESTO', ...)`. Aunque no hay índice dedicado, el índice `turno_medico_fecha_idx` cubre el filtro.

- [ ] **Step 4: Controller, routes, dependencies**

```ts
// turno.dependencies.ts
export const turnoService = createTurnoService({
  repository: createTurnoRepository(db),
});

export const turnoRequireActor = createRequireActor(
  createUsuarioRolRepository(db),
  createUsuarioRepository(db),
  createPacienteRepository(db),
)({
  roles: [
    ROLES.RECEPCIONISTA,
    ROLES.MEDICO,
    ROLES.PACIENTE,
    ROLES.HOSPITAL_ADMIN,
    ROLES.SUPER_ADMIN,
  ],
});
```

```ts
// turno.routes.ts (extracto)
router.get(
  '/turnos',
  authenticate,
  validateQuery(listarTurnosQuerySchema),
  turnoRequireActorHospital,
  controller.listar,
);
router.post(
  '/turnos',
  authenticate,
  validateBody(crearTurnoBodySchema),
  turnoRequireActorHospital,
  controller.crear,
);
router.post(
  '/turnos/:id/estados',
  authenticate,
  validateParams(turnoIdParamsSchema),
  validateBody(registrarEstadoTurnoBodySchema),
  turnoRequireActorHospital,
  controller.registrarEstado,
);
router.post(
  '/turnos/:id/visitas',
  authenticate,
  validateParams(turnoIdParamsSchema),
  validateBody(registrarVisitaBodySchema),
  turnoRequireActorHospital,
  controller.registrarVisita,
);
router.get('/consultorios', authenticate, validateQuery(consultoriosQuerySchema), controller.listarConsultorios);
```

> El orden importa: `validateQuery` antes del middleware de autorización para que un query mal formado devuelva 400 y no 403.

- [ ] **Step 5: Tests**

`turno-service.test.ts`: (a) `crear` inserta `estado_turno` con `disponible`; (b) `disponible → en_atencion` directo se rechaza (debe pasar por `solicitado`/`en_espera`); (c) `en_atencion → atendido` sin `idConsultorio` devuelve 400; (d) `visita` sobre un estado que no es `atendido` devuelve 409; (e) `visita` con `idPaciente` distinto al del estado devuelve 409; (f) turno superpuesto devuelve 409.

`turno-routes.test.ts`: 200; 400 por `fecha` con formato inválido; 400 por `horaFin <= horaInicio` vía `.refine`; 403 sin hospital asignado; 401 sin token.

Run: `npm test -- turno` → PASS.

---

## Task 11: Módulo `farmaco` (catálogo)

**Files:**
- Create: `server/src/modules/farmaco/farmaco.schemas.ts`
- Create: `server/src/modules/farmaco/farmaco.repository.ts`
- Create: `server/src/modules/farmaco/farmaco.service.ts`
- Create: `server/src/modules/farmaco/farmaco.controller.ts`
- Create: `server/src/modules/farmaco/farmaco.routes.ts`
- Create: `server/src/modules/farmaco/farmaco.dependencies.ts`
- Modify: `server/src/app.ts`
- Test: `server/tests/farmaco-service.test.ts`
- Test: `server/tests/farmaco-routes.test.ts`

**Interfaces:**
- Consumes: `farmaco`, `principioActivo`, `excipiente`, `farmacoPA`, `farmacoEX`, `condicion`, `contraindicadoCon`, `contraindicadoEn`.
- Produces:
  - `FarmacoRepository`: `buscarPorId`, `buscarPorTexto`, `listarCondiciones`, `listarContraindicaciones`, `crear(input)`.
  - `FarmacoService`: `obtener`, `buscar`, `listarCondiciones`, `crear`.
  - Rutas: `GET /farmacos?search=`, `GET /farmacos/:id`, `POST /farmacos`, `GET /condiciones`.

- [ ] **Step 1: Schemas Zod**

```ts
import { z } from 'zod';

export const farmacoIdParamsSchema = z.object({ id: z.uuid() });

export const buscarFarmacoQuerySchema = z.object({
  search: z
    .string({ message: 'Ingresa un termino de busqueda.' })
    .trim()
    .min(1, { message: 'Ingresa un termino de busqueda.' })
    .max(100),
  limite: z.coerce.number().int().min(1).max(50).default(20),
});

export const crearFarmacoBodySchema = z.object({
  nombreComercial: z
    .string({ message: 'Ingresa el nombre comercial.' })
    .trim()
    .min(1, { message: 'Ingresa el nombre comercial.' })
    .max(500),
  descripcion: z.string().trim().max(2000).nullish(),
  presentacion: z.string().trim().max(100).nullish(),
  cantidad: z.coerce.number().int().min(1).nullish(),
  unidad: z.string().trim().max(20).nullish(),
  laboratorio: z.string().trim().max(255).nullish(),
  principiosActivos: z
    .array(
      z.object({
        idPrincipioActivo: z.uuid(),
        cantidad: z.coerce.number().int().min(1).nullish(),
        unidad: z.string().trim().max(20).nullish(),
      }),
    )
    .default([]),
  excipientes: z
    .array(
      z.object({
        idExcipiente: z.uuid(),
        cantidad: z.coerce.number().int().min(1).nullish(),
        unidad: z.string().trim().max(20).nullish(),
        funcion: z.string().trim().max(100).nullish(),
      }),
    )
    .default([]),
  contraindicadoEn: z.array(z.uuid()).default([]),
  contraindicadoCon: z.array(z.uuid()).default([]),
});

export type BuscarFarmacoQuery = z.infer<typeof buscarFarmacoQuerySchema>;
export type CrearFarmacoBody = z.infer<typeof crearFarmacoBodySchema>;
```

> `cantidad` + `unidad` en `farmaco` representan el contenido **total del envase** (dosis por unidad × unidades), no stock.

- [ ] **Step 2: Repositorio y servicio**

`buscarPorTexto` usa `ilike` sobre `nombre_comercial`, `descripcion` y `laboratorio`, con `and(isNull(fecha_baja), or(ilike(...)))`.

`crear` envuelve en `withTransaction`:
1. `INSERT farmaco` → `id`.
2. Por cada principio activo: `INSERT farmaco_pa`.
3. Por cada excipiente: `INSERT farmaco_ex`.
4. Por cada condición: `INSERT contraindicado_en`.
5. Por cada fármaco relacionado: `INSERT contraindicado_con` **con `id_farmaco` y `id_farmaco_relacionado` invertidos según corresponda**; el service debe invertir para que la relación quede siempre "fármaco → contrário" y no al revés.
6. Traducir la violación de `contraindicado_con_distintos_check` a `AppError(400, 'AUTOCONTRAINDICACION', ...)`.

- [ ] **Step 3: Controller, routes, dependencies**

Rutas: `GET /farmacos`, `GET /farmacos/:id`, `POST /farmacos`, `GET /condiciones`. Autorización: lectura `authenticate`; escritura requiere `[ROLES.HOSPITAL_ADMIN, ROLES.SUPER_ADMIN]`.

> Nota: `GET /condiciones` también lo expone el módulo `estudio`. Montar un solo router (el de `farmaco`) para no duplicar la ruta.

- [ ] **Step 4: Tests**

`farmaco-service.test.ts`: (a) `crear` inserta las 5 tablas en una transacción; (b) la relación de contraindicación se guarda invertida; (c) `autocontraindicacion` produce 400; (d) `buscar` filtra por `fecha_baja is null`.

`farmaco-routes.test.ts`: 200; 400 sin `search`; 403 sin `HOSPITAL_ADMIN` al crear.

Run: `npm test -- farmaco` → PASS.

---

## Task 12: Módulo `lote` (stock, recetas, retiros)

**Files:**
- Create: `server/src/modules/lote/lote.schemas.ts`
- Create: `server/src/modules/lote/lote.repository.ts`
- Create: `server/src/modules/lote/lote.service.ts`
- Create: `server/src/modules/lote/lote.controller.ts`
- Create: `server/src/modules/lote/lote.routes.ts`
- Create: `server/src/modules/lote/lote.dependencies.ts`
- Modify: `server/src/app.ts`
- Test: `server/tests/lote-service.test.ts`
- Test: `server/tests/lote-routes.test.ts`

**Interfaces:**
- Consumes: `lote`, `estadoLote`, `estadoLoteEnum`, `receta`, `estadoReceta`, `retiro`, `createRequireActor`.
- Produces:
  - `LoteRepository`: `listar({ idHospital, idFarmaco, limit, offset })`, `crear(input)`, `registrarEstadoLote(input)`, `obtenerEstadoLoteActual`, `descontar(input)`, `crearReceta(input)`, `registrarEstadoReceta(input)`, `registrarRetiro(input)`.
  - `LoteService`: `listar`, `crear`, `registrarEstadoLote`, `crearReceta`, `registrarEstadoReceta`, `registrarRetiro`.
  - Rutas: `GET /lotes`, `POST /lotes`, `POST /lotes/:id/estados`, `GET /lotes/:id/estado`, `POST /lotes/:id/retiros`, `GET /recetas`, `POST /recetas`, `POST /recetas/:id/estados`.

- [ ] **Step 1: Schemas Zod**

```ts
import { z } from 'zod';

export const loteIdParamsSchema = z.object({ id: z.uuid() });
export const recetaIdParamsSchema = z.object({ id: z.uuid() });

export const listarLotesQuerySchema = z.object({
  hospitalId: z.uuid(),
  idFarmaco: z.uuid().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const crearLoteBodySchema = z.object({
  idFarmaco: z.uuid(),
  fechaFabricacion: z.coerce.date().nullish(),
  fechaVencimiento: z.coerce.date().nullish(),
  cantidad: z.coerce.number().int().min(1, {
    message: 'La cantidad debe ser mayor a cero.',
  }),
});

export const registrarEstadoLoteBodySchema = z.object({
  estado: z.enum(['disponible', 'vencido', 'defectuoso', 'descartado', 'consumido']),
});

export const crearRecetaBodySchema = z.object({
  idPaciente: z.uuid(),
  idPersona: z.uuid(),
  idFarmaco: z.uuid(),
  idHospital: z.uuid(),
  unidades: z.coerce.number().int().min(1).nullish(),
  dosis: z.string().trim().max(100).nullish(),
  descripcion: z.string().trim().max(2000).nullish(),
  fechaVencimiento: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullish(),
});

export const registrarEstadoRecetaBodySchema = z.object({
  estado: z.enum(['disponible', 'consumida', 'vencida']),
});

export const registrarRetiroBodySchema = z.object({
  idReceta: z.uuid().nullish(),
  cantidad: z.coerce.number().int().min(1, {
    message: 'La cantidad debe ser mayor a cero.',
  }),
  fechaRetiro: z
    .string({ message: 'Ingresa la fecha de retiro.' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, { message: 'La fecha debe tener formato AAAA-MM-DD.' }),
  observacion: z.string().trim().max(2000).nullish(),
});

export type CrearLoteBody = z.infer<typeof crearLoteBodySchema>;
export type CrearRecetaBody = z.infer<typeof crearRecetaBodySchema>;
export type RegistrarRetiroBody = z.infer<typeof registrarRetiroBodySchema>;
```

- [ ] **Step 2: Servicio — la parte transaccional crítica**

```ts
export const ESTADO_INICIAL_LOTE = 'disponible' as const;
export const ESTADO_INICIAL_RECETA = 'disponible' as const;

export interface LoteService {
  crear(input: CrearLoteBody & { idHospital: string; idUsuario: string }): Promise<{ id: string }>;
  registrarRetiro(input: {
    idLote: string;
    idReceta: string | null;
    cantidad: number;
    fechaRetiro: string;
    observacion: string | null;
    idUsuario: string;
  }): Promise<{ id: string }>;
}
```

Implementación de `crear` con `withTransaction`:

```ts
return withTransaction(async (tx) => {
  const repo = createLoteRepository(tx);
  const { id } = await repo.crear({
    idHospital: input.idHospital,
    idFarmaco: input.idFarmaco,
    fechaFabricacion: input.fechaFabricacion ?? null,
    fechaVencimiento: input.fechaVencimiento ?? null,
    cantidad: input.cantidad,
    cantidadDisponible: input.cantidad,
  });
  await repo.registrarEstadoLote({
    idLote: id,
    idUsuario: input.idUsuario,
    estado: ESTADO_INICIAL_LOTE,
  });
  return { id };
});
```

Implementación de `registrarRetiro` con `withTransaction`:

```ts
return withTransaction(async (tx) => {
  const repo = createLoteRepository(tx);
  const loteActual = await repo.buscarPorId(input.idLote);
  if (!loteActual) {
    throw new AppError(404, 'LOTE_NO_ENCONTRADO', 'El lote no existe.');
  }
  if (loteActual.cantidadDisponible < input.cantidad) {
    throw new AppError(
      409,
      'STOCK_INSUFICIENTE',
      'La cantidad solicitada supera el stock disponible.',
    );
  }

  // 1. Descontar stock. El UPDATE lleva el guard en la misma sentencia para
  // que dos retiros concurrentes no puedan sobre-dimensionar.
  const { cantidadDisponible } = await repo.descontar({
    idLote: input.idLote,
    cantidad: input.cantidad,
  });

  // 2. Si hay receta, marcar la como consumida y referenciar ese estado.
  let numeroEstadoReceta: number | null = null;
  if (input.idReceta) {
    const { numero } = await repo.registrarEstadoReceta({
      idReceta: input.idReceta,
      idUsuario: input.idUsuario,
      estado: 'consumida',
    });
    numeroEstadoReceta = numero;
  }

  // 3. Registrar el retiro apuntando al estado recien creado.
  const { id } = await repo.registrarRetiro({
    idLote: input.idLote,
    idReceta: input.idReceta,
    numeroEstadoReceta,
    cantidad: input.cantidad,
    fechaRetiro: input.fechaRetiro,
    observacion: input.observacion,
  });

  return { id };
});
```

El `descontar` debe usar un `UPDATE ... WHERE cantidad_disponible >= :cantidad` y, si `returning()` no trae filas, lanzar `STOCK_INSUFICIENTE`. El `check` de la base es la última línea de defensa, no la primera.

- [ ] **Step 3: Controller, routes, dependencies**

Rutas: `GET /lotes`, `POST /lotes`, `POST /lotes/:id/estados`, `GET /lotes/:id/estado`, `POST /lotes/:id/retiros`, `GET /recetas`, `POST /recetas`, `POST /recetas/:id/estados`.

Autorización: lectura `[RECEPCIONISTA, MEDICO, ENFERMERO, HOSPITAL_ADMIN, SUPER_ADMIN, PACIENTE]`; escritura `[HOSPITAL_ADMIN, ENFERMERO, MEDICO]`. Un `PACIENTE` solo ve sus propias recetas (`res.locals.actor.idPersona`).

- [ ] **Step 4: Tests**

`lote-service.test.ts`: (a) `crear` inicializa `cantidad_disponible = cantidad` y el estado `disponible`; (b) `registrarRetiro` descuenta y crea el `estado_receta` con `consumida` cuando hay receta; (c) `registrarRetiro` sin receta deja `numero_estado_receta` en `NULL` junto con `id_receta` (paridad del `check`); (d) `registrarRetiro` por encima del stock devuelve 409; (e) dos retiros concurrentes que superan el stock dejan `cantidad_disponible >= 0`.

`lote-routes.test.ts`: 200; 400 por `cantidad = 0`; 400 por `fechaRetiro` con formato inválido; 403 sin `HOSPITAL_ADMIN` al crear lote; 401 sin token.

Run: `npm test -- lote` → PASS.

---

## Task 13: Verificación final

- [ ] **Step 1: Suite completa**

Run (desde `server`): `npm test`
Expected: toda la suite verde, incluidos `validate-middleware`, `authorize-middleware`, `profesional-*`, `estudio-*`, `turno-*`, `farmaco-*`, `lote-*` y `migrations`.

- [ ] **Step 2: Tipos y lint**

Run: `npm run typecheck && npm run lint && npm run format:check`
Expected: sin errores.

- [ ] **Step 3: Migraciones desde cero**

```bash
docker compose up -d db
cd server
npm run db:generate   # debe reportar "No schema changes" si el schema ya esta al dia
npm run db:migrate
npm run db:seed
```

Expected: las 9 migraciones (0000–0008) aplican en orden sobre una base vacía.

- [ ] **Step 4: Verificación manual de invariantes**

```sql
-- Un medico sin profesional debe fallar
INSERT INTO persona (nombre, apellido, numero_documento, sexo)
VALUES ('Test', 'SinProfesional', 99999999, 'Otro');
INSERT INTO medico (id_persona, numero_matricula)
SELECT id, 'MP-000' FROM persona WHERE numero_documento = 99999999;
-- esperado: ERROR violando medic_id_persona_profesional_id_persona_fk

-- Hora invertida
INSERT INTO turno (id_hospital, id_persona, id_especialidad, fecha, hora_inicio, hora_fin)
VALUES (/* ... */, CURRENT_DATE, '17:00', '09:00');
-- esperado: ERROR violando turno_horas_coherentes_check

-- Paridad de nulos en retiro
INSERT INTO retiro (id_receta, numero_estado_receta, cantidad, fecha_retiro)
VALUES (/* id existente */, NULL, 1, CURRENT_DATE);
-- esperado: ERROR violando retiro_estado_receta_paridad_check

-- Auto-referencia en contraindicado_con
INSERT INTO contraindicado_con (id_farmaco, id_farmaco_relacionado)
SELECT id, id FROM farmaco LIMIT 1;
-- esperado: ERROR violando contraindicado_con_distintos_check

-- Auto-referencia en la cadena de herencia
DELETE FROM profesional WHERE id_persona = (SELECT id FROM persona WHERE numero_documento = 99999999);
```

- [ ] **Step 5: Smoke de la API**

Levantar el server, autenticar un `HOSPITAL_ADMIN` y un `PACIENTE`, y verificar:
- `GET /turnos?hospitalId=...&fecha=...` responde la lista con el estado actual resuelto.
- Un `PACIENTE` con `GET /recetas` solo ve las propias.
- `POST /lotes/:id/retiros` con cantidad mayor al stock devuelve 409 `STOCK_INSUFICIENTE` y no crea el retiro.

---

## Self-review (cobertura del MER)

| Tabla del MER | Task | Estado |
| --- | --- | --- |
| `Profesional` | 2 | `profesional` (PK = FK a `persona`) |
| `Enfermero` | 2 | `enfermero` (PK = FK a `profesional`, `numero_matricula varchar(20)`) |
| `Farmaceuta` | 2 | `farmaceuta` (ídem) |
| `Medico` | 2 | `medico` (ídem) |
| `Especialidad` | 2 | `especialidad` |
| `MedicoEspecialidad` | 2 | `medico_especialidad` |
| `Estudio` | 4 | `estudio` (+ `id_hospital` nullable) |
| `EstadoEstudio` | 4 | `estado_estudio` (PK compuesta, enum `estado_estudio`) |
| `Condicion` | 3 | `condicion` |
| `EstudioCondicion` | 4 | `estudio_condicion` |
| `Consultorio` | 5 | `consultorio` (`id` PK + unique parcial por hospital) |
| `Turno` | 5 | `turno` (`time` para horas + `check`) |
| `EstadoTurno` | 5 | `estado_turno` (PK compuesta, `id_consultorio`) |
| `Visita` | 5 | `visita` (FK compuesta a `estado_turno`) |
| `Receta` | 6 | `receta` (`id_persona`, `id_hospital` NOT NULL) |
| `EstadoReceta` | 6 | `estado_receta` (PK compuesta, enum `estado_receta`) |
| `Retiro` | 6 | `retiro` (check de paridad + cantidad positiva) |
| `Lote` | 6 | `lote` (check de cantidades) |
| `EstadoLote` | 6 | `estado_lote` (PK compuesta, enum con `vencido`) |
| `Farmaco` | 3 | `farmaco` (`cantidad` = contenido del envase) |
| `PrincipioActivo` | 3 | `principio_activo` |
| `Excipiente` | 3 | `excipiente` |
| `FarmacoPA` | 3 | `farmaco_pa` |
| `FarmacoEx` | 3 | `farmaco_ex` |
| `ContraindicadoCon` | 3 | `contraindicado_con` (`id_farmaco_relacionado`) |
| `ContraindicadoEn` | 3 | `contraindicado_en` |

Middleware: `validateQuery` / `validateParams` → Task 1. Authz por hospital y por paciente → Task 7.

---

## Anexo A: MER de origen

Reproducción textual del MER tal como fue provisto, **solo como referencia de procedencia**. No es la fuente de verdad: la forma ejecutable está en las Tasks 2 a 6, donde las 26 tablas ya están normalizadas a Drizzle (tipos `uuid`, PKs, FKs inline, enums, índices parciales y `check` constraints).

Notación del MER: `PK` clave primaria, `PFK` clave primaria que además es foreign key, `FK` foreign key simple.

```text
Profesional
PFK(Persona)    id_persona: int
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Enfermero
PFK(Profesional) id_persona: int
    numero_matricula: int NOT NULL UNIQUE
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Farmaceuta
PFK(Profesional) id_persona: int
    numero_matricula: int NOT NULL UNIQUE
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Medico
PFK(Profesional) id_persona: int
    numero_matricula: int NOT NULL UNIQUE
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Especialidad
PK id: int
    nombre: varchar
    descripcion: varchar
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
MedicoEspecialidad
PFK(Medico) id_persona: int
PFK(Especialidad) id_especialidad: int
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Estudio
PK id: int
FK(Paciente) id_paciente: int NOT NULL
    descripcion: varchar
    adjunto_url: varchar
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
EstadoEstudio
PK numero: int
PFK(Estudio) id_estudio: int
FK(Usuario) id_usuario: int NOT NULL
    estado: enum("pendiente", "en_revision", "aceptado")
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Condicion
PK id: int
    nombre: varchar
    tipo: varchar
    descripcion: text
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
EstudioCondicion
PKF(Estudio) id_estudio: int
PKF(Condicion) id_condicion: int
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Consultorio
PK numero: int
PFK(Hospital)    id_hospital: int
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Turno
PK id: int
FK(Hospital) id_hospital: int NOT NULL
FK(Medico) id_persona: int NOT NULL
FK(Especialidad) id_especialidad: int NOT NULL
    fecha: date
    hora_inicio: timestamp
    hora_fin: timestamp
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
EstadoTurno
PK numero: int
PFK(Turno) id_turno: int
FK(Usuario) id_usuario: int NOT NULL
FK(Paciente) id_paciente: int
FK(Consultorio) numero_consultorio: int
FK(Consultorio) id_hospital: int
    estado: enum("disponible", "solicitado", "en_espera", "en_atencion", "atendido", "cancelado")
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Visita
PK id: int
FK(Paciente) id_paciente: int NOT NULL
FK(EstadoTurno) numero_estado_turno: int NOT NULL
FK(EstadoTurno) id_turno: int NOT NULL
    observacion: text
    diagnostico: varchar
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Receta
PK id: int
FK(Paciente) id_paciente: int NOT NULL
FK(Medico) id_medico: int NOT NULL
FK(Farmaco) id_farmaco: int NOT NULL
    unidades: int
    dosis: varchar
    descripcion: text
    fecha_vencimiento: date
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
EstadoReceta
PK numero: int
PFK(Receta) id_receta: int
FK(Usuario) id_usuario: int
    estado: enum ("disponible", "consumida", "vencida")
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Retiro
PK id: int
FK(EstadoReceta) numero_estado_receta: int
FK(EstadoReceta) id_receta: int
FK(Lote) id_lote: int
    cantidad: int
    fecha_retiro: date
    observacion: text
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Lote
PK id: int
FK(Hospital) id_hospital: int
FK(Farmaco) id_farmaco: int
    fecha_fabricacion: timestamp
    fecha_vencimiento: timestamp
    cantidad: int
    cantidad_disponible: int
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
EstadoLote
PK numero: int
PFK(Lote) id_lote: int
FK(Usuario) id_usuario: int NOT NULL
    estado: enum ("defectuoso", "descartado", "consumido")
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Farmaco
PK id: int
    nombre_comercial: text
    descripcion: text
    presentacion: varchar
    cantidad: int
    unidad: varchar
    laboratorio: text
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
PrincipioActivo
PK id: int
    codigo_atc: varchar
    nombre_generico: varchar
    nombre_quimico: varchar
    descripcion: text
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
Excipiente
PK id: int
    nombre_generico: varchar
    nombre_quimico: varchar
    descripcion: text
    observaciones: text
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
FarmacoPA
PFK(Farmaco)     id_farmaco: int
PFK(PrincipioActivo) id_principio_activo: int
    cantidad: int
    unidad: varchar
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
FarmacoEx
PFK(Farmaco) id_farmaco: int
PFK(Excipiente) id_excipiente: int
    cantidad: int
    unidad: varchar
    funcion: varchar
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
ContraindicadoCon
PFK(Farmaco) id_farmaco: int
PFK(Farmaco) id_farmaco: int
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
ContraindicadoEn
PFK(Farmaco)     id_farmaco: int
PKF(Condicion) id_condicion: int
    fecha_alta: timestamp
    fecha_actualizacion: timestamp
    fecha_baja: timestamp
```

### Correspondencia MER → tabla real

Los nombres del MER usan `PascalCase` y `PKF` (probable typo por `PFK`); el repo usa `snake_case` y `PFK` se escribe igual.

| MER | Tabla real | PK real | Task |
| --- | --- | --- | --- |
| `Profesional` | `profesional` | `id_persona` → `persona.id` | 2 |
| `Enfermero` | `enfermero` | `id_persona` → `profesional.id_persona` | 2 |
| `Farmaceuta` | `farmaceuta` | `id_persona` → `profesional.id_persona` | 2 |
| `Medico` | `medico` | `id_persona` → `profesional.id_persona` | 2 |
| `Especialidad` | `especialidad` | `id` | 2 |
| `MedicoEspecialidad` | `medico_especialidad` | `id` | 2 |
| `Estudio` | `estudio` | `id` | 4 |
| `EstadoEstudio` | `estado_estudio` | `(id_estudio, numero)` | 4 |
| `Condicion` | `condicion` | `id` | 3 |
| `EstudioCondicion` | `estudio_condicion` | `id` | 4 |
| `Consultorio` | `consultorio` | `id` (el `numero` es único por hospital) | 5 |
| `Turno` | `turno` | `id` | 5 |
| `EstadoTurno` | `estado_turno` | `(id_turno, numero)` | 5 |
| `Visita` | `visita` | `id` | 5 |
| `Receta` | `receta` | `id` | 6 |
| `EstadoReceta` | `estado_receta` | `(id_receta, numero)` | 6 |
| `Retiro` | `retiro` | `id` | 6 |
| `Lote` | `lote` | `id` | 6 |
| `EstadoLote` | `estado_lote` | `(id_lote, numero)` | 6 |
| `Farmaco` | `farmaco` | `id` | 3 |
| `PrincipioActivo` | `principio_activo` | `id` | 3 |
| `Excipiente` | `excipiente` | `id` | 3 |
| `FarmacoPA` | `farmaco_pa` | `id` | 3 |
| `FarmacoEx` | `farmaco_ex` | `id` | 3 |
| `ContraindicadoCon` | `contraindicado_con` | `id` | 3 |
| `ContraindicadoEn` | `contraindicado_en` | `id` | 3 |

### Defectos del MER original y cómo los resuelve este plan

| Defecto | Resolución |
| --- | --- |
| Las 26 tablas declaran `int` en todas las PK | `uuid` con `defaultRandom()` (AGENTS.md) |
| `ContraindicadoCon` declara `id_farmaco` dos veces | `id_farmaco` + `id_farmaco_relacionado` + `check` de desigualdad |
| `EstadoTurno`, `Visita` y `Retiro` declaran FKs de 2 columnas contra PKs de 1 | `Estado*` pasan a PK compuesta `(padre, numero)`; `Consultorio` gana `id` propio |
| `EstadoTurno` declara `numero_consultorio` + `id_hospital` | Una sola columna `id_consultorio` → `consultorio.id` |
| `Retiro` declara `id_receta` y `numero_estado_receta` nullable | FK compuesta + `check` de paridad, porque `MATCH SIMPLE` no valida si alguna columna es `NULL` |
| `estado_lote` no tiene estado activo y `Lote` tiene `fecha_vencimiento` | Se agregan `disponible` y `vencido` al enum |
| `hora_inicio` / `hora_fin` declaradas `timestamp` | `time`, con `check (hora_fin > hora_inicio)` |
| `en_atención` con acento | `en_atencion`, snake_case lowercase como el resto de los enums nuevos |
| `numero_matricula` declarado `int` | `varchar(20)` |
| `Receta.FK(Medico) id_medico` | `id_persona`, consistente con `Turno.id_persona` |
| `id_hospital` ausente en `Estudio` y `Receta` | `NOT NULL` en `Receta`, nullable en `Estudio` |
| `Estado*` sin noción de estado actual | El padre **no** lleva columna `estado`; se deriva de la fila de mayor `numero` |
| Consultas al padre no incluyen el estado actual | `LEFT JOIN LATERAL` sobre `Estado*` en los repositorios de listado |
| Nombres en `PascalCase` y `PKF` | `snake_case` y `PFK` |