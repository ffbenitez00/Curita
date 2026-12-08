# 002 — Roles base y asignación por defecto en el registro

## Contexto

El MER ya define las entidades de autorización: `rol`, `permiso`, `hospital`,
`usuario_rol`, `permiso_rol` y `usuario_permiso`. Sin embargo, **ninguna está en
uso**: no hay seed, repositorios ni lógica que las consuma. Además, el modelo
actual tiene dos limitaciones:

1. `usuario_rol` y `usuario_permiso` usan una **PK compuesta** que incluye
   `id_hospital` y lo marca `NOT NULL`. En PostgreSQL las columnas de una PK son
   implícitamente `NOT NULL`, por lo que es imposible representar un rol global
   (sin hospital). Esto además **viola la convención del MER**
   (`docs/models/README.md`): toda tabla debe tener
   `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`.
2. El registro (historia 001) crea únicamente `persona` + `usuario`, sin asignar
   rol ni crear el registro de paciente. La propia 001 listó "asignación de roles
   o permisos, y alta de `paciente`" como non-goals, que esta historia levanta.

Esta spec **sí modifica el esquema** (a diferencia de 001) y agrega datos base
mediante migraciones.

## Objetivo

Incorporar el modelo de autorización base: dejar las tablas de asignación
preparadas para roles globales y por hospital, sembrar el catálogo inicial de
roles, y hacer que el registro asigne **`PACIENTE` global** y cree la fila
`paciente` de forma **atómica** junto con `persona` y `usuario`. También debe
asignar `PACIENTE` global a los usuarios ya registrados que no tengan rol.

## Historia de usuario

> **Como** persona que se registra en el sistema,
> **quiero** quedar automáticamente como paciente,
> **para** poder acceder a las funcionalidades de paciente sin intervención
> manual una vez que exista el inicio de sesión.

> **Como** responsable del sistema,
> **quiero** que el catálogo de roles exista desde el despliegue,
> **para** poder asignar roles de forma consistente.

## Alcance

**Incluido**

- Cambio de esquema de `usuario_rol` y `usuario_permiso`: `id` surrogate PK,
  `id_hospital` nullable e índice único parcial sobre asignaciones activas.
- Seed idempotente de los roles iniciales mediante migración.
- Asignación de `PACIENTE` global y alta de `paciente` dentro de la transacción
  de `POST /auth/sign-up`.
- Backfill de `PACIENTE` global para usuarios existentes sin rol.
- Actualización de la documentación de referencia del MER en `docs/models/`.

**Fuera de alcance (non-goals)**

- Inicio de sesión, emisión/validación de JWT y sesiones (historia 003).
- Catálogo de permisos y mapeo `permiso_rol` (se diseña junto a los endpoints
  que los usan, historia 004).
- CRUD de `hospital`, `rol`, `permiso` y asignaciones (historia 004).
- Implementación en `native`.
- Cambios en el contrato de `POST /auth/sign-up` y `POST /auth/availability`.

## Criterios de aceptación

### CA01 — Esquema de asignaciones con alcance global

- `usuario_rol` y `usuario_permiso` deben tener un `id uuid PRIMARY KEY DEFAULT
gen_random_uuid()` (convención del MER).
- `id_hospital` debe ser nullable en ambas tablas.
- Una fila con `id_hospital IS NULL` representa una asignación **global**; con
  valor, una asignación **dentro de ese hospital**.

### CA02 — Coexistencia de roles globales y por hospital

- Un mismo usuario debe poder tener un rol global (`id_hospital NULL`) y el mismo
  u otro rol en uno o más hospitales, como filas distintas.
- Ejemplo válido: `(U, PACIENTE, NULL)` y `(U, MEDICO, Hospital A)`.

### CA03 — Unicidad de asignación activa

- No debe existir más de una asignación **activa** idéntica
  `(id_usuario, id_rol, id_hospital)`.
- La unicidad debe considerar `NULL` como un valor (no como distinto), de modo
  que `(U, PACIENTE, NULL)` activo no pueda duplicarse.
- Aplica igual a `usuario_permiso` con `id_permiso`.

### CA04 — Baja lógica y reasignación

- Una asignación con `fecha_baja` no nula se considera inactiva.
- Debe poder reasignarse el mismo rol luego de una baja lógica (la restricción de
  unicidad solo alcanza a las filas activas).

### CA05 — Seed del catálogo de roles

- Al aplicar las migraciones deben existir los roles `SUPER_ADMIN`,
  `HOSPITAL_ADMIN`, `MEDICO`, `ENFERMERO`, `RECEPCIONISTA`, `PACIENTE` y
  `AUDITOR`.
- El seed debe ser idempotente: reaplicarlo no duplica ni falla
  (`ON CONFLICT (nombre) DO NOTHING`).
- El código referencia los roles por `rol.nombre`, que es `UNIQUE`; no se
  hardcodean UUIDs.

### CA06 — Registro asigna `PACIENTE` global

- Al confirmar un registro válido, el sistema debe crear una asignación
  `(usuario, PACIENTE, id_hospital = NULL)` dentro de la misma transacción.
- Si el rol `PACIENTE` no existe (seed no aplicado), el registro debe fallar con
  `500` sin dejar datos parciales.

### CA07 — Registro crea la fila `paciente`

- Al confirmar un registro válido, el sistema debe crear una fila `paciente` con
  `id_persona` de la persona creada y `obra_social` nula.

### CA08 — Atomicidad

- `persona`, `usuario`, `usuario_rol` y `paciente` se crean en una única
  transacción.
- Si cualquiera falla, se hace `ROLLBACK` y no queda ninguna entidad parcial.
- Se mantiene el comportamiento de 001: duplicados de documento/email → `409`.

### CA09 — Backfill de usuarios existentes

- Al aplicar las migraciones, todo `usuario` sin asignación activa debe recibir
  `PACIENTE` global.
- El backfill no debe duplicar asignaciones ni afectar usuarios que ya tienen
  alguna asignación activa.

### CA10 — Contrato sin cambios

- La respuesta de `POST /auth/sign-up` sigue siendo
  `{ id, personaId, nombre, apellido, numeroDocumento, email }`.
- No se exponen roles, permisos ni `password_hash` en la respuesta.

## Arquitectura — server

Se respeta el layering objetivo (`routes → controllers → services →
repositories → db`) y la estructura existente del módulo `auth`.

```
server/src/
  db/
    schema/usuario_rol.ts           # id PK, id_hospital nullable, índice único parcial
    schema/usuario_permiso.ts       # idem
    migrations/                      # 0001 (esquema), 0002 (seed), 0003 (backfill)
  modules/
    auth/
      auth.service.ts               # extiende signUp: asignar PACIENTE + crear paciente
      auth.dependencies.ts          # inyecta rol / usuarioRol / paciente repos
    rol/
      rol.repository.ts             # buscarPorNombre(nombre, executor)
      rol.constants.ts              # ROLES.PACIENTE = 'PACIENTE'
    usuario/usuarioRol.repository.ts  # asignar({ idUsuario, idRol, idHospital }, executor)
    paciente/paciente.repository.ts   # crear({ personaId, obraSocial? }, executor)
```

- `services`/`repositories` no importan Express.
- Los repositorios reciben el executor (`tx`) como parámetro, igual que
  `persona`/`usuario`, para participar de la misma transacción.
- `auth.dependencies.ts` construye los nuevos repositorios y su `transaction`
  pasa a exponer `persona`, `usuario`, `rol`, `usuarioRol` y `paciente`.

### Cambio de esquema (`usuario_rol`)

```ts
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

`usuario_permiso` recibe el mismo tratamiento cambiando `idRol` por `idPermiso`.
`permiso_rol` **no se modifica** en esta historia: su PK compuesta no tiene el
problema de `NULL`.

Verificación al generar: confirmar que Drizzle Kit emite `NULLS NOT DISTINCT`
junto con el `WHERE` del índice y que el nombre de la PK (`usuario_rol_id_pk`)
coincide con el que genera el snapshot. Si el generador no soporta la
combinación, el `CREATE UNIQUE INDEX` se completa a mano en la migración.

SQL equivalente de la migración de esquema:

```sql
ALTER TABLE "usuario_rol" ADD COLUMN "id" uuid DEFAULT gen_random_uuid() NOT NULL;
ALTER TABLE "usuario_rol" DROP CONSTRAINT "usuario_rol_id_usuario_id_rol_id_hospital_pk";
ALTER TABLE "usuario_rol" ADD CONSTRAINT "usuario_rol_id_pk" PRIMARY KEY ("id");
ALTER TABLE "usuario_rol" ALTER COLUMN "id_hospital" DROP NOT NULL;
CREATE UNIQUE INDEX "usuario_rol_asignacion_activa_idx"
  ON "usuario_rol" ("id_usuario", "id_rol", "id_hospital")
  NULLS NOT DISTINCT
  WHERE "fecha_baja" IS NULL;
```

### Seed de roles (migración de datos)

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

### Backfill (migración de datos)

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

### Flujo del registro

`signUp` conserva el orden actual y suma dos operaciones dentro de la misma
transacción:

1. `hasher.hash(password)`
2. `BEGIN`
3. pre-chequeo de documento y email (409)
4. `persona.crear(...)`
5. `usuario.crear({ personaId, passwordHash })`
6. `rol.buscarPorNombre('PACIENTE')` → si no existe, `AppError 500`
   (`REQUIRED_ROLE_MISSING`)
7. `usuarioRol.asignar({ idUsuario, idRol, idHospital: null })`
8. `paciente.crear({ personaId })`
9. `COMMIT`

Cualquier fallo entre 4 y 8 revierte todo (CA08).

## Semántica de alcance de roles

- `id_hospital IS NULL` → el rol aplica en todo el sistema (global). Es el caso
  de `PACIENTE` y `SUPER_ADMIN`.
- `id_hospital NOT NULL` → el rol aplica solo dentro de ese hospital (staff).
- La resolución de permisos de 003 combinará las asignaciones globales del
  usuario con las del hospital en contexto.

Esta decisión es **implícita**: no se agrega una columna `ambito` al catálogo de
roles. La consecuencia es que la base no impide asignar por error un rol de staff
como global; la consistencia se sostiene desde el código, que solo crea
asignaciones globales para `PACIENTE` (sign-up) y `SUPER_ADMIN` (operación de
administración de 004).

## Workflow de migraciones

Según AGENTS.md: editar schema → `db:generate` → revisar migración → `db:migrate`.
Las migraciones de datos (seed y backfill) se crean con el modo _custom_ de
Drizzle Kit para que queden versionadas y se apliquen con `db:migrate`:

1. `npm run db:generate` → migración de esquema (PK, nullability, índice).
2. `npm run db:generate -- --custom --name=seed_roles` → migración vacía que se
   completa con el `INSERT ... ON CONFLICT`.
3. `npm run db:generate -- --custom --name=backfill_paciente` → migración del
   backfill.

No se edita ninguna migración ya aplicada. En entornos nuevos, `db:migrate`
deja esquema, roles y backfill (sin filas a backfillear) en un solo paso.

## Testing

- `server` (Vitest + supertest):
  - Service: `signUp` asigna `PACIENTE` global y crea `paciente` en la misma
    transacción; rollback total si falla la resolución del rol o el alta.
  - Service: falla con `500` si el rol `PACIENTE` no existe.
  - Repositorios con executor fake: `rol.buscarPorNombre`,
    `usuarioRol.asignar`, `paciente.crear`.
  - Ruta: `POST /auth/sign-up` mantiene el `201` y el contrato sin cambios.
  - Se actualizan los fakes de `tests/auth-service.test.ts` para los nuevos
    repositorios.
- Verificación de migraciones: tras `db:migrate`, los 7 roles existen; reejecutar
  el seed no duplica; el backfill asigna `PACIENTE` solo a usuarios sin rol
  activo.

## Dependencias nuevas

- Ninguna. Se reutilizan Drizzle ORM, Zod, argon2 y la infraestructura existente.

## Trazabilidad CA ↔ artefactos

| CA   | Artefacto                                                      |
| ---- | -------------------------------------------------------------- |
| CA01 | Schema `usuario_rol`/`usuario_permiso` + migración de esquema  |
| CA02 | `id_hospital` nullable + FKs existentes                        |
| CA03 | Índice único parcial `NULLS NOT DISTINCT`                      |
| CA04 | Predicado `WHERE fecha_baja IS NULL` del índice único          |
| CA05 | Migración `seed_roles`                                         |
| CA06 | `auth.service.ts` + `rol.repository` + `usuarioRol.repository` |
| CA07 | `auth.service.ts` + `paciente.repository`                      |
| CA08 | `withTransaction` extendido con los cuatro inserts             |
| CA09 | Migración `backfill_paciente`                                  |
| CA10 | Contrato de 001 sin modificar + tests de ruta                  |
