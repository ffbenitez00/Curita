# PACIENTE asignable desde administración de usuarios

> **For agentic workers:** pasos con checkbox. Ejecutar en orden; detenerse ante cualquier falla y reportarla. No hacer `git add` ni `git commit` salvo pedido explícito.

**Goal:** permitir que un `SUPER_ADMIN` global asigne y revoque el rol `PACIENTE` desde la administración de usuarios, manteniendo el alta pública del portal y garantizando que el rol siempre tenga una ficha activa en `paciente`.

**Architecture:** `PACIENTE` sigue siendo un rol global (`id_hospital = NULL`). La política se aplica en el `server` (validación de alcance y transacción de asignación) y se refleja en el `client` (catálogo, etiquetas y visibilidad para actores no globales). El alta pública sigue asignando `PACIENTE` por su propio camino y ahora comparte el mismo repositorio idempotente para asegurar la ficha.

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Vitest; React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3, TanStack Query v5.

**Referencias:** `docs/plans/008-gestion-usuarios.md`, `docs/plans/015-admin-usuarios-contexto.md`, `docs/plans/016-orden-tablas.md`.

**Nota de ejecución:** sin commits (working tree). No ejecutar `git add` / `git commit`.

**Estado:** implementado en `server` y `client`, con tests y verificación de tipos/lint/build.

---

## 1. Decisión aprobada

| Punto                          | Decisión                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Quién puede asignar `PACIENTE` | Sólo un `SUPER_ADMIN` global (`rolesGlobal` incluye `SUPER_ADMIN` y no tiene hospital activo)          |
| Quién puede revocarlo          | Sólo un `SUPER_ADMIN` global; `HOSPITAL_ADMIN` no puede verlo en el selector ni revocarlo              |
| Alcance del rol                | Global: `usuario_rol.id_hospital = NULL`                                                               |
| Ficha de paciente              | Asignar `PACIENTE` asegura una fila activa en `paciente`: la crea si falta o reactiva una dada de baja |
| Atomicidad                     | La asignación y el aseguramiento de la ficha ocurren en la misma transacción                           |
| Revocación                     | Revocar `PACIENTE` no elimina ni da de baja la fila de `paciente`; sólo se cierra la asignación        |
| Alta pública                   | Sin cambios funcionales: sigue creando la cuenta, asignando `PACIENTE` y asegurando la ficha           |
| Última asignación              | Se mantiene la regla general: no se puede revocar la última asignación activa de una cuenta            |

## 2. Reglas y contrato

- `ROLES_ASIGNABLES` incluye `PACIENTE` en `server` y `client`.
- `ROLES_GLOBALES` incluye `PACIENTE` en `server` y `client`.
- `HOSPITAL_ADMIN` que intente asignar `PACIENTE` recibe `403 ROL_GLOBAL_NO_PERMITIDO`.
- Cualquier actor que intente asociar `PACIENTE` a un hospital recibe `422 ROL_GLOBAL_CON_HOSPITAL`.
- El filtro de usuarios del `client` oculta los roles globales a actores no globales; el `server` vuelve a validar aunque la UI los oculte.
- En el detalle y en las columnas de roles, un actor no global sólo ve las asignaciones de su hospital, por lo que la asignación global `PACIENTE` no se muestra ni se puede revocar desde su sesión.
- `GET /pacientes` y sus requisitos de alcance quedan fuera de este cambio.

## 3. Implementación

### Server

- [x] Agregar `ROLES.PACIENTE` a `ROLES_ASIGNABLES`.
- [x] Validar en `resolverHospitalAsignacion` que sólo un `SUPER_ADMIN` global asigne roles globales.
- [x] Crear la ficha al dar de alta una cuenta con `rolInicial = PACIENTE` dentro de la transacción de alta.
- [x] Al agregar `PACIENTE` a una cuenta existente, asegurar la ficha y crear la asignación en una transacción.
- [x] Agregar `PacienteRepository.asegurarActivo` como upsert idempotente que reactiva fichas dadas de baja.
- [x] Reutilizar `asegurarActivo` en el alta pública de `auth.service`.
- [x] Mantener intacta la obra social y los datos clínicos al reactivar una ficha.

### Client

- [x] Agregar `PACIENTE` al catálogo asignable, a los roles globales y a las etiquetas.
- [x] Ocultar `PACIENTE` del alta, de la asignación y del filtro para actores no globales.
- [x] Mantener la revocación visible sólo para `SUPER_ADMIN` global.

### Documentación

- [x] Registrar la política en este plan.
- [x] Actualizar las referencias de los planes 008 y 015 para que no contradigan la nueva decisión.

## 4. Tests

- [x] `HOSPITAL_ADMIN` no puede crear una cuenta con `PACIENTE`.
- [x] `SUPER_ADMIN` puede crear una cuenta con `PACIENTE`, la asignación es global y se asegura la ficha.
- [x] `SUPER_ADMIN` no puede asociar `PACIENTE` a un hospital.
- [x] `HOSPITAL_ADMIN` no puede agregar `PACIENTE` a una cuenta existente.
- [x] `SUPER_ADMIN` agrega `PACIENTE` y la ficha se asegura en la misma transacción.
- [x] Los roles hospitalarios siguen usando el camino no transaccional existente.
- [x] El repositorio `asegurarActivo` hace upsert y devuelve `personaId`.
- [x] El alta pública sigue asegurando la ficha y no duplica el paciente.

## 5. Verificación

Ejecutar desde `server`:

```bash
npm test
npm run typecheck
npm run lint
```

Ejecutar desde `client`:

```bash
npm run typecheck
npm run lint
npm run build
```

**Resultados (2026-11-08):**

- `server`: `npm test` → 54 archivos, 1020 tests aprobados; `npm run typecheck` y `npm run lint` sin errores.
- `client`: `npm run typecheck` sin errores; `npm run lint` sin errores (sólo warnings preexistentes de Storybook); `npm run build` correcto.
- Tests específicos de la política: `usuario-service.test.ts` (24 tests), `auth-service.test.ts` (36), `repositories.test.ts` (7) y `paciente-service.test.ts` (13).

## 6. Riesgos y límites conocidos

- **Última asignación:** una cuenta que sólo tiene `PACIENTE` no puede quedar sin roles por la regla `ULTIMO_ROL`. Para desvincularla hay que asignarle otro rol primero o dar de baja la cuenta. Es coherente con el resto del módulo, pero debe explicarse en soporte.
- **Ficha preexistente:** si la persona ya tenía una ficha de paciente dada de baja, asignar `PACIENTE` la reactiva. Es intencional para no dejar el rol sin ficha, pero conviene que el operador lo sepa.
- **Alcance de pacientes:** el permiso `pacientes.ver` y el alcance de `GET /pacientes` son un tema preexistente, independiente de esta política. No se modificaron en este plan.
- **Migraciones:** no se requiere migración; el rol ya está sembrado y `usuario_rol.id_hospital` ya admite `NULL`.
