# RBAC por permisos: catálogo, autorización y alcances

> **For agentic workers:** Pasos con checkbox. Ejecutar en orden; detenerse ante cualquier falla y reportarla.

**Goal:** Que el sistema pase de autorizar **por rol** a autorizar **por permiso**: catálogo de 41 permisos que cubre las funcionalidades nuevas del spec, middleware `createRequirePermiso` en el servidor, filtrado de navegación y guards por permiso en el cliente, alcances de filas (propios vs todos) en los services, y las piezas nuevas que el spec exige: módulo/vista de condiciones y contraindicaciones y configuración de tolerancia por hospital.

**Architecture:** El rol queda como **contenedor** que agrupa permisos (`permiso_rol`); la autoridad de acceso pasa a ser `permiso`. El servidor apila `requirePermiso` encima del `createRequireActor` existente (rol + alcance de hospital no se tocan). El cliente lee `session.permisos` (ya viaja en `GET /auth/me`) para filtrar nav y rutas. Los alcances de filas (hospital, propios, "tras recepción") son una capa de filtrado en los services, no permisos nuevos.

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Vitest + supertest · React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3, TanStack Query v5, React Router v8.

**Referencia de formato:** `docs/plans/008-gestion-usuarios.md`. **Contexto de catálogo:** Bloque 10 y 11 del plan 008 (catálogo actual de 26 permisos).

**Nota de ejecución:** el usuario no pidió commits; dejar la implementación en el working tree para su review final. No ejecutar `git add` / `git commit`. La Tarea 0 de este plan (3 commits previos) ya fue realizada manualmente por el usuario (`83c5c24`, `e1af353`, `f0cda7a`).

---

## El punto de partida

La autorización hoy es **100% por rol** y el modelo de permisos existe solo como datos sin efecto:

| Pieza | Estado actual |
| --- | --- |
| `createRequireActor` (`middleware/authorize.ts`) | Única autoridad: listas de roles hardcodeadas en cada `*.dependencies.ts` |
| `session.permisos` (`auth.service.ts:246-250`) | Ya se calcula en `GET /auth/me` (roles ∪ directos) y el tipo del cliente lo tiene (`types/auth.ts:90`) — **nadie lo consume para decidir acceso** |
| `guards.tsx` / `dashboard-nav.ts` | Filtran por `session.roles`, ocultando link o ruta |
| `permiso` / `permiso_rol` | Catálogo de 26 permisos + matriz; solo lectura en `/dashboard/roles` |
| Alcances "propios vs todos" | No existen: `GET /turnos` filtra solo por hospital; ningún endpoint filtra por `idPersona` del actor |
| `condicion` / `contraindicado_en` / `contraindicado_con` | **Schema completo** (`db/schema/`), sembrado, pero **sin módulo server** (`modules/condicion` no existe) ni vista |
| `usuario_permiso` | Tabla sin escritura ni uso (se mantiene fuera de alcance) |

### Hallazgos que condicionan el diseño

1. **El seed es solo aditivo.** `seed.ts` inserta permisos y `permiso_rol` con `onConflictDoNothing` y nunca borra. Renombrar/eliminar permisos del catálogo deja huérfanos visibles en la UI de la matriz, y **las asignaciones viejas no se revocan** (p. ej. RECEPCIONISTA conservaría `pacientes.gestionar`). Este plan agrega un paso de reconciliación.
2. **`permiso_rol` tiene `fecha_baja`** (baja lógica que `PUT /roles/:id/permisos` y `listarNombresPorRoles` respetan). La reconciliación no puede ser un simple insert: hay que resetear las asignaciones de los roles del catálogo y reconstruirlas.
3. **El cliente ya tipa `permisos: string[]` en `Session`** y `usePermisos.ts` ya existe para la matriz: el bloque cliente es agregado, no nuevo.
4. **Docker sirve imágenes build-eadas sin volúmenes**: para verificar hay que `docker compose up --build client server`.
5. **Módulos inexistentes:** no hay `modules/receta`, ni de `visita`/atención, ni de `historial`. Los permisos `recetas.*`, `atenciones.ver` e `historial.ver` quedan **adelantados en el catálogo** (seed) hasta que esos módulos se construyan en planes posteriores. No se crean endpoints fantasma.

---

## Decisiones tomadas

Resueltas con el usuario antes de implementar. No reabrir sin consultarle.

| Decisión | Valor |
| --- | --- |
| Autoridad de acceso | **Permiso-first**: el cliente (nav, guards) decide por `session.permisos`; el servidor apila `requirePermiso` sobre `createRequireActor`. El rol queda como contenedor de permisos |
| Formato de permisos | Se conserva `MODULO.recurso` minúsculas. Nuevo sufijo de alcance **`_todos`**: `X.ver` = ámbito restringido (propios / del hospital), `X.ver_todos` = todos los del ámbito |
| Catálogo | **41 permisos** (ver abajo). Se elimina `estudios.gestionar` (reemplazado por `estudios.subir` + `estudios.verificar`) |
| Alcance de filas | Capa de filtrado en el **service**, no permiso oculto: `*_ver_todos` → sin filtro extra; solo `X.ver` → filtra por actor (`idPersona`) o flujo. El portal de PACIENTE filtra por actor siempre. El historial aplica regla de flujo (solo tras recepción efectiva) |
| ENFERMERO | **No atiende**: sin `turnos.atender`. Recibe `turnos.ver`, `pacientes.ver`, `historial.ver`, `estudios.ver`, `profesionales.ver`, `lotes.ver` |
| MEDICO fármacos | **Ambos**: `farmacos.ver` (catálogo para consulta) y selección de fármacos dentro de `recetas.emitir` (emisión de receta) |
| RECEPCIONISTA | **No** mantiene `pacientes.gestionar` (busca por DNI con `pacientes.ver`) |
| FARMACEUTA lotes | `lotes.recibir` + `lotes.dar_de_baja` además de `lotes.ver` (sin `lotes.despachar`) |
| AUDITOR | **Alcance por hospital**, 100% lectura, sin `historial.ver` (confidencialidad clínica) |
| Condiciones/contraindicaciones | Vista + permisos nuevos `condiciones.ver` / `condiciones.gestionar`; escritura **solo SUPER_ADMIN** por ahora |
| SUPER_ADMIN | Recibe los 41 (todos); único con `roles.gestionar_permisos`, `condiciones.gestionar`, `hospitales.crear/editar` y alcance global |
| Seeds | El catálogo sigue siendo **código** (se siembra y se lee, no se crea desde la UI). Lo que se gestiona sigue siendo la matriz rol → permiso |
| Commits | Ninguno: todo queda en el working tree |

### Fuera de alcance

Documentado, no implementado en este plan.

| Fuera de alcance | Nota |
| --- | --- |
| Vistas de flujo: reserva de turnos portal, "Mis Turnos", subir estudios, emisión de recetas, dispensación, recepción de turnos, ejecución de atención | Son features grandes con sus endpoints; este plan deja catálogo y guards listos |
| Endpoints `recetas.*`, `atenciones.ver`, `historial.ver`, `estudios.subir/verificar`, `turnos.solicitar/programar/recepcionar` como rutas nuevas | Los permisos existen en el catálogo; los endpoints se construyan con cada feature. Donde ya existen rutas equivalentes (estados de turno, estudio), se les pone el permiso encima en Bloque 5 |
| `usuario_permiso` (permisos directos por usuario) | La tabla existe y `auth.service` la lee, pero sin UI ni endpoint de escritura. No entra |
| Migración de todos los `requireActor` a permiso | Se apila `requirePermiso` **encima**; las listas de rol se retiran solo donde sobren, sin reescribir los dominios |
| `docs/models/` | No cambia el modelo de datos (solo filas de seed). Sí revisar si `docs/specs`/`docs/flows` mencionan el catálogo viejo |

---

## Catálogo final: 41 permisos

| Módulo | Permisos |
| --- | --- |
| `usuarios` (5) | `ver`, `crear`, `editar`, `dar_de_baja`, `gestionar_roles` |
| `hospitales` (4) | `ver`, `crear`, `editar`, **`configurar`** (minutos de tolerancia del hospital propio) |
| `roles` (2) | `ver`, `gestionar_permisos` |
| `turnos` (8) | `ver`, **`ver_todos`**, **`solicitar`**, **`programar`**, `gestionar`, `cancelar`, **`recepcionar`**, **`atender`** |
| `atenciones` (1) | **`ver`** (histórico de visitas y estados) |
| `estudios` (3) | **`subir`**, `ver`, **`verificar`** (vigente/rechazado → alta de condición). Se elimina `estudios.gestionar` |
| `recetas` (4) | **`ver`** (propias), **`ver_todos`**, **`emitir`**, **`dispensar`** |
| `condiciones` (2) | **`ver`**, **`gestionar`** (carga de condiciones y contraindicaciones) |
| `historial` (1) | **`ver`** (tras recepción efectiva) |
| `pacientes` (2) | `ver`, `gestionar` |
| `profesionales` (2) | `ver`, `gestionar` |
| `farmacos` (2) | `ver`, `gestionar` |
| `lotes` (4) | `ver`, `recibir`, `despachar`, `dar_de_baja` |
| `auditoria` (1) | `ver` |

### Matriz rol → permiso

| Rol | Permisos |
| --- | --- |
| `SUPER_ADMIN` | **Los 41** (`PERMISOS_SEED.map`), único con `roles.gestionar_permisos`, `condiciones.gestionar`, `hospitales.crear/editar`, alcance global |
| `PACIENTE` (7) | `pacientes.ver` (ámbito propio), `turnos.ver`, `turnos.solicitar`, `turnos.cancelar`, `recetas.ver`, `estudios.ver`, `estudios.subir` |
| `MEDICO` (11) | `turnos.ver`, `turnos.atender`, `turnos.cancelar`, `pacientes.ver`, `historial.ver`, `estudios.ver`, `condiciones.ver`, `recetas.emitir`, `farmacos.ver`, `profesionales.ver`, `lotes.ver` |
| `ENFERMERO` (6) | `turnos.ver`, `pacientes.ver`, `historial.ver`, `estudios.ver`, `profesionales.ver`, `lotes.ver` |
| `HOSPITAL_ADMIN` (lista explícita) | `usuarios.*` (5), `hospitales.ver`, `hospitales.configurar`, `roles.ver`, `turnos.ver`, `turnos.ver_todos`, `turnos.programar`, `turnos.gestionar`, `turnos.cancelar`, `atenciones.ver`, `estudios.ver`, `estudios.verificar`, `pacientes.ver`, `pacientes.gestionar`, `profesionales.*`, `farmacos.*`, `lotes.*`, `auditoria.ver` |
| `RECEPCIONISTA` (5) | `turnos.ver`, `turnos.ver_todos`, `turnos.recepcionar`, `atenciones.ver`, `pacientes.ver` |
| `FARMACEUTA` (8) | `pacientes.ver`, `farmacos.ver`, `farmacos.gestionar`, `lotes.ver`, `lotes.recibir`, `lotes.dar_de_baja`, `recetas.ver_todos`, `recetas.dispensar` |
| `AUDITOR` (13, hospital) | `auditoria.ver`, `usuarios.ver`, `roles.ver`, `hospitales.ver`, `turnos.ver`, `turnos.ver_todos`, `atenciones.ver`, `estudios.ver`, `recetas.ver_todos`, `pacientes.ver`, `profesionales.ver`, `farmacos.ver`, `lotes.ver` |

Regla de implicancia: la ruta exige `X.ver`; el scope mira `X.ver_todos` para decidir si filtra. Todos los roles que ven todo reciben **ambos** explícitamente (sin lógica de implicancia en el middleware).

---

## Plan de ejecución

Diez bloques en orden estricto. Los tres primeros son la base (catálogo, labels, cliente); los bloques 4 a 6 son el motor de permisos del servidor; el 7 y 8 construyen condiciones/contraindicaciones; el 9 cierra tolerancia; el 10 verifica todo.

| # | Bloque | Gate |
| --- | --- | --- |
| 1 | Catálogo de 41 permisos + matriz explícita + reconciliación de seed (purga de huérfanos y reset de `permiso_rol`) | `npm run db:seed` dos veces seguidas · conteos SQL por rol correctos · `npm test` + `npm run typecheck` PASS |
| 2 | Cliente: `ETIQUETAS_MODULO` con `recetas`, `atenciones`, `historial`, `condiciones` | `npm run build` · `npm run lint` |
| 3 | Cliente permiso-first: `useTienePermiso`, guard `RequirePermiso`, `NAV_GROUPS` por permiso | `npm run build` · `npm run lint` + stories |
| 4 | Server: `createRequirePermiso` en `authorize.ts` + tests unitarios | `npm test -- authorize` PASS |
| 5 | Aplicar `requirePermiso` a las rutas existentes (usuario, turno, estudio, lote, farmaco, paciente, profesional, permiso/rol, hospital) | `npm test` sin regresiones · un 403 probado por permiso faltante |
| 6 | Alcances en services: `turnos.ver_todos` vs propios, regla de flujo, dispensar limitado | `npm test` PASS con casos de alcance |
| 7 | Módulo server `condicion`: CRUD de condiciones y contraindicaciones | `npm test -- condicion` PASS |
| 8 | Vista cliente "Condiciones y contraindicaciones" | `npm run build` · `npm run lint` + stories |
| 9 | `hospitales.configurar`: endpoint + form de minutos de tolerancia | `npm test` + `npm run build` |
| 10 | Verificación final completa | typecheck/lint/test/prettier · `docker compose up --build client server` · smoke con `admin@curita.com` |

### Bloque 1 — catálogo y reconciliación de seeds

**`server/src/db/seeds/permisos.ts`**

- Reescribir `PERMISOS_SEED` con los 41 permisos y descripciones en español (sin tildes), marcando con comentario los nuevos. Eliminar `estudios.gestionar`.
- Reescribir `ASIGNACIONES_ROL_SEED` con **listas explícitas por rol** (salvo `SUPER_ADMIN = PERMISOS_SEED.map(...)`), copiando la matriz de arriba tal cual. No usar filtros `startsWith` para `HOSPITAL_ADMIN`: la lista explícita es revisable en el diff.

**`server/src/db/seed.ts` — reconciliación (obligatoria, ver Hallazgo 1 y 2)**

Antes del insert:

1. **Purgar permisos huérfanos**: `DELETE FROM permiso WHERE nombre NOT IN (catálogo)`. Verificar antes el FK de `usuario_permiso.id_permiso` (`onDelete`): si es `restrict`, borrar primero las `usuario_permiso` apuntantes (son cero en la práctica, pero el orden tiene que ser explícito en código y comentado).
2. **Resetear `permiso_rol` de los roles del catálogo**: `DELETE FROM permiso_rol WHERE id_rol IN (roles seed)` e insertar la matriz completa (`onConflictDoNothing` ya no alcanza por la `fecha_baja` lógica, ver Hallazgo 2). Los roles fuera del catálogo (si los hubiera) no se tocan.

`seedPermisos` sigue con `onConflictDoNothing` para los 41. Mantener la semántica de reporte (`console.warn` de rol/permiso faltante) de `seedPermisoRol`.

**Verificación manual**: `npm run db:seed` dos veces (segunda con 0 escrituras nuevas), y contra la DB dev (`docker compose exec -T db psql -U curita -d curita`):

- `SELECT count(*) FROM permiso` → 41, sin `estudios.gestionar`.
- Conteo de permisos activos por rol = los de la tabla de la matriz.
- `RECEPCIONISTA` sin `pacientes.gestionar` y `ENFERMERO` sin `turnos.gestionar` (regresiones que el seed aditivo no habría revocado).

### Bloque 2 — labels del cliente

**`client/src/types/permiso.ts`** — `ETIQUETAS_MODULO` agrega `recetas: 'Recetas'`, `atenciones: 'Atenciones'`, `historial: 'Historial'`, `condiciones: 'Condiciones'`. Revisar el fallback de `agruparPorModulo`/`ETIQUETAS_MODULO[modulo]` para que un módulo sin label no rompa (hoy asume label fijo).

Verificar que `RolPermisosModal` agrupe y muestre 41 chips (el modal ya agrupa por prefijo y suma por módulo; solo labels nuevos).

### Bloque 3 — cliente permiso-first

| Archivo | Cambio |
| --- | --- |
| `hooks/usePermisos.ts` o nuevo `hooks/useTienePermiso.ts` | `useTienePermiso(): (nombre: string) => boolean` sobre `session.permisos` (ya está en `types/auth.ts:90` y llega de `/auth/me`). Considerar `useTieneAlguno(names[])` |
| `routes/guards.tsx` | Nuevo `RequirePermiso permiso="...">`: 404 o redirect a `/dashboard` si el permiso falta. `RequireArea` por rol **se mantiene** (el área dashboard/portal sigue siendo de rol: un paciente no entra al dashboard aunque tenga permisos) |
| `lib/dashboard-nav.ts` | `NavItem` gana `permiso: string` (además de `roles`, que se puede migrar a `permiso` en el mismo paso donde cada item mapee 1:1). `Sidebar` filtra contra `useTienePermiso`. Ítems sin permiso declarado quedan solo tras filtro de rol (default conservador) |
| `routes/AppRoutes.tsx` | Las rutas de features existentes que tengan permiso claro (p. ej. `/dashboard/roles` → `roles.ver`) se envuelven en `RequirePermiso` |

Regla: **el guard de rol decide "puede ver el área" y el permiso decide "puede ver esta vista"**. Ocultar el link no reemplaza al guard: toda ruta con item de nav gana también su `RequirePermiso`.

Stories: `RequirePermiso` no es componente visual, pero si se agrega algún ítem/estado de nav condicional, actualizar la story de `Sidebar` existente con los casos con/sin permiso.

### Bloque 4 — `createRequirePermiso` (server)

En `server/src/middleware/authorize.ts`, junto a `createRequireActor`:

```typescript
export function createRequirePermiso(nombres: string[]): RequestHandler
```

- Lee el `usuarioId` de `res.locals.actor` (se asume que corre **después** de `authenticate` y, en rutas de hospital, después de `requireActor`).
- Carga en una query: permisos por roles del usuario (`permisoRepository.listarNombresPorRoles`, el mismo que usa `auth.service`) ∪ permisos directos (`usuario_permiso`).
- Si falta alguno → `AppError` 403 `PERMISO_INSUFICIENTE` con `{ requeridos, tiene }` en details (útil para debug y para tests).
- Sin cache entre requests por ahora (misma query barata que `/auth/me`); documentar que si se optimiza, la cache es por request, nunca entre requests.

Tests unitarios en `server/tests/`: concesión por rol, concesión por permiso directo (fila `usuario_permiso` insertada en el test), 403 con faltantes, combinación con `requireActor` (rol pasa, permiso falla y viceversa).

### Bloque 5 — aplicar permisos a rutas existentes

Una tabla de `ruta → permiso` por módulo, aplicada en `*.routes.ts` con `createRequirePermiso` encima del middleware de rol/hospital existente (**sin quitar** `requireActor`: rol + alcance siguen mandando):

| Módulo | Rutas (existentes) | Permiso |
| --- | --- | --- |
| `usuario` | `GET/POST/PATCH`, roles, baja/reactivar | `usuarios.ver` en lectura; `usuarios.crear` / `usuarios.editar` / `usuarios.dar_de_baja` / `usuarios.gestionar_roles` en escrituras |
| `turno` | `GET /turnos` | `turnos.ver` |
| `turno` | escrituras de estado | `turnos.recepcionar` si el estado destino es recepción/inicio de visita; `turnos.atender` para el resto de transiciones; `turnos.cancelar` para cancelación; `turnos.gestionar` para altas/reprogramación/baja de turnos habilitados |
| `estudio` | lectura | `estudios.ver` |
| `estudio` | escritura de estados | `estudios.verificar` si la transición es vigente/rechazado; si hoy se usa `estudios.gestionar` en código, reemplazar por `estudios.subir` (carga) o `estudios.verificar` según corresponda |
| `lote` | lectura / recibir / despachar / baja | `lotes.ver` / `lotes.recibir` / `lotes.despachar` / `lotes.dar_de_baja` |
| `farmaco` | lectura / escritura | `farmacos.ver` / `farmacos.gestionar` |
| `paciente` | lectura / escritura | `pacientes.ver` / `pacientes.gestionar` |
| `profesional` | lectura / escritura | `profesionales.ver` / `profesionales.gestionar` |
| `permiso`/`rol` | `GET /roles`, `GET /permisos` | `roles.ver` |
| `permiso`/`rol` | `PUT /roles/:id/permisos` | `roles.gestionar_permisos` (además del check actual de SUPER_ADMIN global) |
| `hospital` | `GET /hospitales` | `hospitales.ver` |
| `dashboard` | sin permiso nuevo | Queda tras `RequireArea`/`requireActor` como está |

Donde el spec define una vista que hoy no existe (`turnos.solicitar`, `recetas.emitir`, `estudios.subir` como escritura propia del paciente…), **no se crea endpoint**: el permiso queda en catálogo esperando su feature.

Gate: `npm test` completo sin regresiones; además un test por dominio crítico (usuario, turno, lote) que verifique 403 con el permiso quitado del rol del actor (helper de test que borra `permiso_rol` y espera 403).

### Bloque 6 — alcances de filas en services

| Dónde | Regla |
| --- | --- |
| `turno.service` listados | Si el actor tiene `turnos.ver_todos` → filtro actual (hospital). Si solo `turnos.ver` → filtrar por `idPersona` del actor (turnos donde es profesional solicitante/atendiente o, para PACIENTE, solicitante). Requiere que el repo acepte el filtro extra |
| `receta` (futuro) / cualquier lectura de recetas | `recetas.ver` + PACIENTE → solo las suyas. `recetas.ver_todos` → todas (FARMACEUTA cruza hospitales: su búsqueda por DNI **no se acota al hospital**, decisión del spec; el stock dispensado sí es del hospital propio) |
| `historial` (futuro) | `historial.ver` + regla de flujo: el paciente tiene una visita/turno en recepción efectiva reciente. La regla vive en el service, no en el middleware |
| Dispensación (futuro) | `recetas.dispensar` valida stock del lote del hospital y estados de receta dentro del service |
| `paciente`/`usuario` edición | Regla de negocio ya prevista: nunca editar `numeroDocumento` (los endpoints actuales no lo permiten; mantener) |

Si un alcance no tiene endpoint todavía (recetas, historial), se documenta la regla en el comment del módulo cuando ese módulo se construya; **no se inventa el endpoint acá**. Lo que sí se implementa y testea acá es `turnos.ver_todos` vs `turnos.ver` (los endpoints existen).

### Bloque 7 — módulo server `condicion`

`server/src/modules/condicion/` completo (routes → controller → service → repository, sin Express en service/repository):

| Método | Ruta | Permiso |
| --- | --- | --- |
| `GET` | `/condiciones` (listado con contraindicaciones anidadas) | `condiciones.ver` |
| `POST` | `/condiciones` (alta; nombre único entre activas, ya hay índice) | `condiciones.gestionar` |
| `PATCH` | `/condiciones/:id` (editar; `DELETE` lógico = `fecha_baja`) | `condiciones.gestionar` |
| `POST` | `/condiciones/:id/contraindicados` (par condición × fármaco → `contraindicado_en`) | `condiciones.gestionar` |
| `DELETE` | `/condiciones/:id/contraindicados/:idContraindicado` (baja lógica) | `condiciones.gestionar` |
| `POST` | `/farmacos/:id/contraindicados` (par fármaco × fármaco → `contraindicado_con`) | `condiciones.gestionar` |
| `DELETE` | `/farmacos/:id/contraindicados/:idRelacionado` | `condiciones.gestionar` |

- Rutas montadas en `app.ts` junto a los demás módulos.
- Sin `requireActor` de hospital: es catálogo global (igual que `permiso`). El único gate es `authenticate` + `createRequirePermiso`.
- Validar en service: no auto-contraindicarse (ya hay `check` en el schema, traducir a 422), unicidad entre activas (409), referencias existentes (404).
- Tests: alta/edición/baja de cada entidad, 403 sin permiso, duplas repetidas, fármaco consigo mismo.

### Bloque 8 — vista cliente "Condiciones y contraindicaciones"

| Archivo | Contenido |
| --- | --- |
| `types/condicion.ts` | `Condicion`, `ContraindicadoEn`, `ContraindicadoCon`, requests |
| `services/condicion.service.ts` | `listar`, `crear`, `editar`, `darDeBaja`, `agregarContraindicacionEn`, `quitarContraindicacionEn`, `agregarContraindicacionCon`, `quitarContraindicacionCon` |
| `hooks/useCondiciones.ts` | Queries + mutations con invalidación |
| `pages/dashboard/Condiciones.tsx` | Composición |
| `components/condiciones/*` | Tabla de condiciones, modal de alta/edición, panel de contraindicaciones (fármaco × condición y fármaco × fármaco con select de fármacos existentes) |
| `lib/dashboard-nav.ts` | Ítem "Condiciones y contraindicaciones" en el grupo de farmacia/catálogos, `permiso: 'condiciones.gestionar'` (visible también con `condiciones.ver` en modo lectura, siguiendo el patrón de `HOSPITAL_ADMIN` en `/dashboard/roles`) |
| `routes/AppRoutes.tsx` | Ruta con `RequirePermiso` |

`select` de fármacos: reusar `GET /farmacos` existente. Stories obligatorias de tabla, modal y panel.

### Bloque 9 — `hospitales.configurar` (tolerancia)

- **Server**: `PATCH /hospitales/:id/configuracion` (o sobre el hospital del actor) con `{ minutosTolerancia }`, permiso `hospitales.configurar`, acotado: HOSPITAL_ADMIN solo su hospital (el alcance ya lo da `requireActor` + `idHospitalActivo`), SUPER_ADMIN cualquiera (`permitirAlcanceGlobal`).
  - **Precondición a verificar**: si `hospital` no tiene columna de tolerancia, agregarla con `db:generate` → revisar SQL → `db:migrate` (workflow del AGENTS.md). Es el único cambio de schema del plan.
- **Client**: form en la sección de hospital del HOSPITAL_ADMIN (o en el header de la sección donde ya vive el picker de hospital), con `RequirePermiso 'hospitales.configurar'`.
- Si al llegar acá la columna/config no encaja limpio en el schema, **detenerse y reportar** antes de forzar.

### Bloque 10 — verificación final

1. `npm run typecheck` y `npm run lint` en `client` y `server` (0 errores; las 15 warnings de eslint son preexistentes).
2. `npm test` en `server` completo.
3. `npm run build` en `client`.
4. Prettier solo sobre archivos tocados.
5. `npm run db:seed` dos veces + conteos SQL (repetir lo del Bloque 1 contra la DB de docker).
6. `docker compose up --build client server` y smoke manual con `admin@curita.com` / `CuritaDemo1234`: `/dashboard/roles` muestra 41 permisos agrupados en 14 módulos; la vista "Condiciones" carga; un usuario sin `usuarios.ver` recibe 403/redirect.
7. Reportar cualquier desvío; no commitear.

---

## Global Constraints

- Layered: `routes → controllers → services → repositories → db`. Ningún import de Express en services ni repositories.
- ESM con extensión `.js` en imports relativos de `server`.
- Comentarios de código en español, sin tildes. UI copy y docs en español.
- TypeScript `strict` en los tres paquetes.
- Sin `npm run db:push`. Solo `db:generate`, revisión manual del SQL y `db:migrate`.
- Los tests del server usan fakes, no base real. Métodos de repository nuevos entran en `server/tests/repositories.test.ts`.
- Errores con `AppError` y `code` en snake_case en mayúsculas (`PERMISO_INSUFICIENTE`).
- El catálogo de permisos es **código**: se siembra y se revisa en el diff. No existe `POST /permisos`.
- **Cada componente UI nuevo tiene su `.stories.tsx`**. Sin story no se considera completo.
- Pre-commit (husky) corre lint-staged + commitlint: como no hay commits en este plan, no aplica aún.

## Review Focus

1. **¿El seed revoca lo que tiene que revocar?** La reconciliación purga huérfanos y resetea `permiso_rol`: verificar que `RECEPCIONISTA` quedó sin `pacientes.gestionar` y que `estudios.gestionar` desapareció de la DB **y** de la UI de la matriz.
2. **¿`db:seed` sigue siendo idempotente?** Dos corridas seguidas: la segunda sin escrituras y sin tocar lo ya correcto.
3. **¿Se apiló `requirePermiso` o se reemplazó `requireActor`?** Tiene que ser apilado: quitar el rol/hospital check sería un hueco de alcance.
4. **¿El 403 de permiso es distinguible del 403 de rol?** `PERMISO_INSUFICIENTE` con `requeridos/ tiene` en details.
5. **¿La nav y los guards usan el mismo criterio?** Un ítem oculto por permiso no puede seguir accesible por URL directa: toda ruta con ítem de nav tiene `RequirePermiso`.
6. **¿`turnos.ver` sin `ver_todos` filtra por actor y no por hospital?** Es el primer alcance real; testear con dos actores distintos.
7. **¿El SUPER_ADMIN global pasa `requirePermiso` en todos los 41?** Su matriz sale de `PERMISOS_SEED.map`; si alguien filtra el map, se rompe en silencio.
8. **¿`PUT /roles/:id/permisos` y el seed conviven?** Si el SUPER_ADMIN edita la matriz y después corre `db:seed`, el reset la sobreescribe: documentado y aceptado (el seed es autoritativo en dev), pero no debe reventar.
9. **¿El módulo `condicion` no importa Express en service/repository y respeta baja lógica?** `fecha_baja` en las tres entidades; unicidad solo entre activas.
10. **¿La tolerancia quedó acotada al hospital del actor?** HOSPITAL_ADMIN no puede escribir la config de otro hospital ni la global.
11. **¿Los permisos adelantados (`recetas.*`, `atenciones.ver`, `historial.ver`) no generan endpoints fantasma ni rutas vacías en la UI?** Existen como filas de catálogo; ningún guard apunta a una vista inexistente.
12. **¿`docker compose up --build` refleja los cambios?** Las imágenes no tienen volúmenes; sin rebuild la verificación miente.

## Self-review

| Requisito del usuario | Dónde se resuelve |
| --- | --- |
| Aceptación del listado de 41 permisos con matriz por rol | Catálogo + matriz de este plan, Bloque 1 |
| ENFERMERO sin `turnos.atender` | Matriz, Bloque 1 (lista explícita) |
| MEDICO con catálogo de fármacos y emisión de receta | `farmacos.ver` + `recetas.emitir` en la matriz |
| RECEPCIONISTA sin `pacientes.gestionar` | Matriz, Bloque 1 + verificación SQL |
| FARMACEUTA con `lotes.recibir` y `lotes.dar_de_baja` | Matriz, Bloque 1 |
| AUDITOR con alcance hospital y solo lectura | Matriz (13 permisos, sin escrituras) |
| SUPER_ADMIN con la matriz completa | `PERMISOS_SEED.map` + único con `roles.gestionar_permisos` |
| Vista y permiso para carga de condiciones y contraindicaciones | `condiciones.gestionar`: Bloque 7 (server) y Bloque 8 (vista) |
| El permiso decide acceso (RBAC), no solo decora la matriz | Bloques 3 (cliente) y 4-5 (server) |
| Alcance propios vs todos | Bloque 6 (`*_ver_todos` + reglas de flujo) |
| Reestructuración del formato de permisos | Convención conservada + sufijo `_todos` + módulos nuevos (Catálogo) |
| Tolerancia por hospital (HOSPITAL_ADMIN) | Bloque 9 |
