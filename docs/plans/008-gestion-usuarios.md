# Gestión de usuarios + vistas por rol + configuración de cuenta

> **For agentic workers:** REQUIRED SUB-SKILL: usar `superpowers:subagent-driven-development` o `superpowers:executing-plans`. Pasos con checkbox.

**Goal:** Permitir el alta, baja, modificación de datos y gestión de roles de usuarios staff (médico, farmacéutico, enfermero, recepcionista, administrador de hospital, auditor) con alcance por hospital, y exponerlo en el cliente junto con un selector de vistas por rol y una pantalla de configuración de cuenta.

**Architecture:** Dos capas. El servidor gana un módulo `usuario` completo y un módulo `hospital`, más una extensión de `createRequireActor` para que un `SUPER_ADMIN` global pueda operar sobre cualquier hospital. El cliente gana un layout operativo único para todo el staff, un contexto de "vista activa" (rol + hospital) que el usuario puede cambiar desde un selector en el header, y una pantalla de gestión de usuarios.

**Tech Stack:** Express 5, Drizzle ORM 0.45, PostgreSQL 17, Zod 4, Vitest + supertest · React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3, TanStack Query v5, React Router v8.

**Referencia de formato:** `docs/plans/007-modelo-completo.md`. **Referencia de layout y guards:** `docs/plans/006-dashboard-super-admin.md`.

**Nota de ejecución:** el usuario no pidió commits; dejar la implementación en el working tree para su review final. No ejecutar `git add` / `git commit`.

---

## El punto de partida

La gestión de usuarios **no existe de ningún lado**. No es una pantalla que falta: falta la API entera.

### Servidor

`server/src/modules/usuario/` tiene tres repositories y nada más. No hay `routes`, `controller`, `service` ni `schemas`. Búsqueda exhaustiva de `/usuarios`, `crearUsuario`, `listarUsuarios`, `actualizarUsuario`, `cambiarRol`, `asignarRol` en todo `server/src/`: cero coincidencias.

El sign-up actual es exclusivamente de pacientes. `signUpSchema` no acepta ningún campo de rol, y `auth.service.ts:150` asigna `PACIENTE` hardcodeado.

Lo que sí existe y hay que aprovechar:

| Pieza | Ubicación | Qué aporta |
| --- | --- | --- |
| `usuario_rol` con `id_hospital` nullable | `db/schema/usuarioRol.ts` | `NULL` = rol global, uuid = rol acotado a hospital |
| `createRequireActor` | `middleware/authorize.ts:155` | Rol global + rol + alcance de hospital en una query |
| `SessionRol[]` y `SessionHospital[]` | `auth.service.ts:60-83` | El agrupamiento por hospital ya existe |
| `withTransaction` | `db.ts` | El patrón de transacción de `auth.service.ts:112` |
| `passwordHasher` (argon2id) | `lib/password.ts` | `hash` y `verify` con hash dummy anti-timing |

### Cliente

`/dashboard/usuarios` y `/dashboard/roles` ya existen como rutas, apuntando a `SectionPlaceholder`. No hay componente de tabla, modal, select, paginación, toast ni campo de búsqueda. `session.permisos` viene siempre vacío.

---

## Decisiones tomadas

Resueltas con el usuario antes de implementar. No reabrir sin consultarle.

| Decisión | Valor |
| --- | --- |
| Autorización | Solo por **rol**. `permiso` / `permiso_rol` no participan de la decisión de acceso: el Bloque 10 los siembra como catálogo y el Bloque 11 los hace gestionables, pero ningún middleware los consulta |
| Rol Farmacéuta | Se agrega `FARMACEUTA` a `ROLES` con su migración de seed |
| Vistas | Un **layout operativo único** para todo el staff |
| Vista activa | `Context` + `localStorage`, la URL queda intacta |
| Contraseña inicial | La define el admin en el alta; `must_change_password = true` al crear |
| Perfil propio | El usuario edita **solo email y teléfono** |
| Pacientes | Excluidos del alta y de la gestión; se registran solos |
| Alcance | `SUPER_ADMIN` opera sobre cualquier hospital; `HOSPITAL_ADMIN` solo sobre el suyo |
| Módulo hospital | Se arma `modules/hospital/` completo |
| `permitirAlcanceGlobal` | `true` en **todos** los dominios (lote, turno, profesional, estudio, farmaco, usuario, hospital) |
| Baja de profesional | Cancela turnos pendientes con notificación a solicitantes |
| Seeds | Solo **catálogos**. Las tablas transaccionales (`turno`, `visita`, `receta`, `lote`, `retiro`, `estudio`) y las historias (`estado_*`) no se siembran: son datos clínicos, no catálogo |
| Permisos | El catálogo de `permiso` es **código**, no dato editable: se siembra y se lee. Lo que se gestiona es la **matriz rol → permiso** |
| Alcance de la matriz | `permiso_rol` es global (no tiene `id_hospital`), asi que solo el `SUPER_ADMIN` global escribe. `HOSPITAL_ADMIN` lee |

### Lo que la vista activa **no** es

El selector de vistas es una afordancia de UI, **no una frontera de seguridad**. El server sigue autorizando contra *todos* los roles del usuario: `createRequireActor({ roles: [...] })` significa "cualquiera de estos", así que un médico+recepcionista pasa los dos middlewares sin ningún cambio.

Por eso la vista activa vive solo en el cliente. Persistirla en el servidor (columna + claim en el JWT) obligaría a cambiar el contrato de authz de los cinco dominios del plan 007 y no agregaría nada: el usuario sigue teniendo el rol en la base.

### Fuera de alcance

Queda documentado, no implementado en este bloque.

| Fuera de alcance | Qué falta cuando se abordagem |
| --- | --- |
| Invitación por email | Servicio de email, `POST /auth/invitaciones`, tabla de tokens con expiración, endpoint de verificación. Hoy la contraseña la define el admin y se la comunica fuera de banda |
| Reset de contraseña por admin | Endpoint propio + verificación de identidad del admin + auditoría |
| Invalidar otros tokens al cambiar la contraseña | Requiere version de token en el JWT. No hay Refresh Token en el sistema |
| Rate limit en `PATCH /auth/password` | Habría que agregarlo junto con Refresh Token |
| Bitácora de auditoría de estas acciones | Existe la ruta `/dashboard/auditoria` como placeholder, sin modelo |
| Permisos granulares como mecanismo de **autorización** | `permiso` se siembra y se gestiona (Bloques 10 y 11), pero la autorización sigue siendo **por rol**: ningún middleware consulta `permiso` ni `usuario_permiso`. Usarlos para decidir acceso es un bloque aparte |
| Permisos por **usuario** (`usuario_permiso`) | La tabla existe pero sigue sin métodos de escritura y sin uso. El Bloque 11 solo maneja la matriz `rol → permiso` |
| Editar `numeroDocumento` | Únicamente por admin, en un bloque posterior |
| UI de profesionales, estudios, turnos, farmacia | Siguen como `SectionPlaceholder`; este plan solo construye las piezas compartidas que van a necesitar |

---

## Hallazgos que condicionan el diseño

### 1. `SUPER_ADMIN` no puede operar sobre un hospital puntual

`middleware/authorize.ts:210` valida el alcance contra las asignaciones:

```typescript
const tieneAcceso = asignaciones.some(
  (asignacion) => asignacion.idHospital === hospitalSolicitado,
);
```

Un `SUPER_ADMIN` tiene una sola asignación, `(SUPER_ADMIN, null)`. Como `null !== <uuid>`, da 403 en toda ruta con hospital obligatorio. Y es intencional: está documentado en `lote.dependencies.ts:28` como *"un SUPER_ADMIN sin asignacion a ese hospital tambien queda fuera"*.

**Efecto colateral a tener presente:** hoy `GET /lotes?hospitalId=X` le denies a un super admin. Este bloque agrega la opción que lo habilita, **pero no cambia el comportamiento de `lote` ni de los otros cuatro dominios**. Es opt-in.

**Y es por eso que el service tiene que re-validar.** Si el middleware deja pasar, la verificación real del alcance queda en el service. Confiar solo en el middleware sería un agujero.

### 2. No existe `GET /hospitales`

El selector de hospital del super admin no tiene de dónde sacar datos. Lo único parecido es el array `hospitales[]` dentro de `GET /dashboard/resumen`, que es un endpoint de dashboard: acoplarse a eso para un picker es mala capa. Se arma `modules/hospital/`.

### 3. `resolveLanding` no aguanta múltiples roles

`client/src/lib/landing.ts:12` es una cadena de `if` que devuelve un único destino por prioridad de rol. Con varios roles hay que dejar de devolver un path fijo: la función pasa a resolver el conjunto de vistas y el contexto elige cuál está activa.

### 4. El único índice de permisos está vacío

`persona_email_lower_idx` es un `uniqueIndex` sobre `lower(email)` (`persona.ts:37`), no parcial. Postgres trata los NULL como distintos, así que varios `usuario` sin email conviven — pero dos usuarios no pueden compartir email ignorando mayúsculas. El alta tiene que devolver 409 con un mensaje que diga que la persona ya existe, no un error genérico de unique.

---

## Plan de ejecución

Doce bloques en orden estricto. Los cuatro primeros son servidor y no tienen dependencia entre sí más allá del orden natural; del quinto en adelante son cliente y consumen la API. Los bloques 10 y 11 son una segunda tanda, agregada a pedido del usuario: catálogos y permisos. El bloque 12 es una tercera: los usuarios de demostración, que se apoyan en esos catálogos.

| # | Bloque | Gate |
| --- | --- | --- |
| 1 | `createRequireActor` con override de alcance global · `rolesGlobal` en el actor · rol `FARMACEUTA` · `must_change_password` · `permitirAlcanceGlobal: true` en 7 dominios | `npm test -- authorize-middleware` sin regresiones · `npm test -- migrations` PASS · `db:generate` → "No schema changes" |
| 2 | `modules/hospital/` completo · repositorios faltantes | `npm test -- hospital` PASS · `npm test -- repositories` PASS |
| 3 | Módulo `usuario`: alta transaccional, roles, listado, edición, baja | `npm test -- usuario` PASS con los 11 casos de reglas de negocio |
| 4 | `PATCH /auth/password` · `PATCH /auth/perfil` | `npm test -- auth` PASS sin regresiones |
| 5 | Cliente: `DataTable`, `Modal`, `FormField`, tipos de paginación | `npm run build` · `npm run lint` + stories |
| 6 | Cliente: `Select`, `SearchField`, `Pagination`, `Toast` | `npm run build` · `npm run lint` + stories |
| 7 | Cliente: `VistaContext`, selector de vistas, layout único, guard, sidebar por rol | `npm run build` · `npm run lint` |
| 8 | Cliente: types, service, hooks y pantalla de gestión de usuarios | `npm run build` · `npm run lint` + stories |
| 9 | Cliente: `/cuenta` con perfil y cambio de contraseña | `npm run build` · `npm run lint` + stories |
| 10 | Seeds de catálogos: `permiso`, `permiso_rol`, `especialidad`, `condicion`, `principio_activo`, `excipiente`, `farmaco`, `farmaco_pa`, `farmaco_ex`, `contraindicado_en`, `contraindicado_con`, `consultorio` | `npm run db:seed` dos veces seguidas sin error · `db:generate` → "No schema changes" |
| 11 | Módulo `permiso` + Tab "Roles y permisos" en `/dashboard/roles` | `npm test -- permiso` PASS · `npm run build` · `npm run lint` + stories |
| 12 | Seed de usuarios: `persona`, `usuario`, `usuario_rol` y subtipos, uno por rol | `npm run db:seed` dos veces seguidas: la segunda con 0 escrituras · `POST /auth/sign-in` OK en los 8 roles |

### Bloques 1 a 4 — servidor

#### Bloque 1: authz y rol Farmacéuta

**`middleware/authorize.ts`**

Agregar a `ActorOpciones`:

```typescript
/**
 * Cuando es `true` y el actor tiene alguno de `rolGlobal`, se saltea la
 * verificacion de asignacion en el hospital solicitado. Los middlewares que lo
 * activan deben re-validar el alcance en el service: el middleware solo deja
 * pasar, no autoriza.
 */
permitirAlcanceGlobal?: boolean;
```

En el cuerpo del middleware, reemplazar el bloque de alcance (líneas 205-222) por la versión que distingue rol global de rol de hospital:

```typescript
const esGlobal = asignaciones.some(
  (asignacion) =>
    asignacion.idHospital === null && rolGlobal.includes(asignacion.rolNombre),
);

if (hospitalIdParam || hospitalIdQuery || hospitalIdBody) {
  if (!hospitalSolicitado) {
    next(forbidden());
    return;
  }
  const tieneAcceso =
    esGlobal || // el super admin global no tiene asignacion por hospital
    asignaciones.some(
      (asignacion) => asignacion.idHospital === hospitalSolicitado,
    );
  if (!tieneAcceso) {
    next(forbidden());
    return;
  }
  idHospitalActivo = hospitalSolicitado;
} else {
  idHospitalActivo =
    asignaciones.find((asignacion) => asignacion.idHospital !== null)
      ?.idHospital ?? null;
}
```

Agregar `rolesGlobal` a `res.locals.actor`, para que los services no tengan que deducir si un rol es global o de hospital comparando contra `null`:

```typescript
res.locals.actor = {
  usuarioId,
  idPersona: usuario?.personaId ?? null,
  roles: nombres,
  rolesGlobal: asignaciones
    .filter((asignacion) => asignacion.idHospital === null)
    .map((asignacion) => asignacion.rolNombre),
  idHospitalActivo,
};
```

Actualizar `lib/auth-context.ts` con el campo nuevo. **No cambiar el comportamiento de ningún middleware existente**: `permitirAlcanceGlobal` queda en `false` por defecto y solo lo activan los middlewares nuevos de `usuario` y `hospital`.

**`modules/rol/rol.constants.ts`** — agregar `FARMACEUTA: 'FARMACEUTA'`.

**Migración `0009`** — dos cambios en un solo archivo, siguiendo el patrón de `0002_seed_roles.sql` (seed) y `0000` (schema):

1. Agregar columna `must_change_password` boolean NOT NULL DEFAULT true a `usuario`.
2. Insert del rol `FARMACEUTA`.

El orden importa: Drizzle detecta el `ALTER TABLE` y el `INSERT`, el snapshot refleja ambos.

**`modules/usuario/usuario.dependencies.ts`** — el `requireActor` nuevo:

```typescript
export const usuarioRequireHospital = requireActor({
  roles: [ROLES.SUPER_ADMIN, ROLES.HOSPITAL_ADMIN],
  hospitalIdQuery: 'hospitalId',
  hospitalIdBody: 'hospitalId',
  permitirAlcanceGlobal: true,
});
```

**Activar `permitirAlcanceGlobal: true` en los 7 dominios.** Editar los archivos `*dependencies.ts` existentes y agregar la opción:

| Archivo | Middleware(s) a modificar |
| --- | --- |
| `profesional.dependencies.ts` | `profesionalRequireActor` |
| `estudio.dependencies.ts` | `estudioRequireActor` |
| `turno.dependencies.ts` | `turnoRequireHospital`, `turnoRequireAdmin`, `turnoRequireEstado`, `turnoRequireVisita` |
| `farmaco.dependencies.ts` | `farmacoRequireAdmin` |
| `lote.dependencies.ts` | `loteRequireHospital`, `loteRequireAdmin`, `loteRequireDespacho`, `loteRequireMedico` |
| `usuario.dependencies.ts` (nuevo) | `usuarioRequireHospital` |
| `hospital.dependencies.ts` (nuevo) | `hospitalRequireSuperAdmin` |

En cada uno: `permitirAlcanceGlobal: true` y `roles` incluye `ROLES.SUPER_ADMIN` donde corresponda (ya está en todos excepto `farmacoRequireAdmin` que no lo tiene — agregarlo ahí también para coherencia).

Esto arregla el bug actual: un `SUPER_ADMIN` que hoy recibe 403 en `GET /lotes?hospitalId=X` pasa a poder operar. Los services de esos dominios **no necesitan re-validar** porque `permitirAlcanceGlobal` solo habilita el paso al super admin global; para los otros roles el middleware sigue exigiendo asignación en el hospital.

#### Bloque 2: módulo hospital y repositorios

**`modules/hospital/`** — pasa de un solo repository a un módulo completo:

| Archivo | Contenido |
| --- | --- |
| `hospital.schemas.ts` | `listarHospitalesQuerySchema` |
| `hospital.repository.ts` | agregar `listarActivos()` sobre el `listarPorIds` existente |
| `hospital.service.ts` | `listarActivos()` |
| `hospital.controller.ts` | `listar` |
| `hospital.dependencies.ts` | `hospitalService`, `hospitalRequireSuperAdmin` (`rolGlobal: [SUPER_ADMIN]`) |
| `hospital.routes.ts` | `GET /hospitales` |

**Repositorios que faltan.** Hoy solo hay `crear` y dos `buscar`:

| Repositorio | Métodos nuevos |
| --- | --- |
| `PersonaRepository` | `actualizar`, `buscarPorEmailExcluyendo` |
| `UsuarioRepository` | `listarPorHospital`, `actualizarPasswordHash`, `darDeBaja`, `reactivar` |
| `UsuarioRolRepository` | `listarPorUsuario`, `listarPorHospital`, `darDeBajaAsignacion`, `listarAsignacionesPorIds` |
| `RolRepository` | `listarActivos` |

`listarPorHospital` filtra por `usuario_rol.id_hospital`, no por una columna de `usuario`, porque `usuario` no tiene `id_hospital`. Un usuario que sólo tiene un rol global (`PACIENTE`) no aparece en este listado, que es exactamente lo que se quiere: la pantalla es de staff.

#### Bloque 3: módulo usuario

Montado en `/` desde `app.ts`, como los otros cinco dominios.

| Método | Path | Authz |
| --- | --- | --- |
| `GET` | `/hospitales` | `rolGlobal: [SUPER_ADMIN]` |
| `GET` | `/usuarios` | `usuarioRequireHospital` |
| `POST` | `/usuarios` | `usuarioRequireHospital` |
| `GET` | `/usuarios/:id` | `usuarioRequireHospital` |
| `PATCH` | `/usuarios/:id` | `usuarioRequireHospital` |
| `POST` | `/usuarios/:id/roles` | `usuarioRequireHospital` |
| `DELETE` | `/usuarios/:id/roles/:idRol` | `usuarioRequireHospital` |
| `POST` | `/usuarios/:id/baja` | `usuarioRequireHospital` |
| `POST` | `/usuarios/:id/reactivar` | `usuarioRequireHospital` |

**Envelope de listado.** El cliente no tiene paginación en ninguna pantalla, así que esta es la primera. El shape es genérico y vive en `client/src/types/api.ts`:

```typescript
type Paginado<T> = {
  items: T[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
};
```

Query de `GET /usuarios`: `hospitalId` (requerido), `q`, `rol`, `estado` (`activos` | `bajas` | `todos`), `pagina`, `porPagina`. Orden por apellido y nombre.

**Alta.** Una transacción con hasta cinco inserts: `persona`, `usuario`, `usuario_rol` por cada rol, y `profesional` + subtipo si algún rol es profesional. Si el rol inicial es `PACIENTE`, también asegura la fila de `paciente` (plan 017). Va con el `TransactionRunner` de `auth.dependencies.ts`, no con `db` directo. El usuario se crea con `must_change_password = true` (default de la migración).

**Roles asignables por API:** `HOSPITAL_ADMIN`, `MEDICO`, `ENFERMERO`, `FARMACEUTA`, `RECEPCIONISTA`, `AUDITOR` y `PACIENTE` (este último sólo por un `SUPER_ADMIN` global; ver plan 017).

| Regla | Comportamiento | Motivo |
| --- | --- | --- |
| Alcance del actor | Si `actor.rolesGlobal` no incluye `SUPER_ADMIN`, el `hospitalId` debe estar en las asignaciones del actor. Si no, 403 | Requisito del usuario. Re-validación en el service, no solo en el middleware |
| Roles globales | `SUPER_ADMIN` y `PACIENTE` sólo los asigna un `SUPER_ADMIN` global; `HOSPITAL_ADMIN` recibe 403 | `SUPER_ADMIN` se promueve por consola con `db:seed:super-admin`; `PACIENTE` mantiene el alta pública y, desde el plan 017, también puede asignarse desde una cuenta global autorizada |
| Múltiples roles | Se acepta un array. El índice único parcial `(id_usuario, id_rol, id_hospital)` deduplica | Requisito del usuario: una persona puede ser varias cosas |
| Rol profesional | `MEDICO`, `ENFERMERO` y `FARMACEUTA` exigen `numeroMatricula` y crean `profesional` + `medico`/`enfermero`/`farmaceuta` en la misma transacción | Son tablas separadas con `numero_matricula` único |
| Email o documento repetidos | 409 con mensaje que sugiera "el usuario ya existe, agregale el rol" | Cubre el caso de promover un paciente ya registrado |
| Auto-darse de baja | 422 | Traba al último administrador |
| Quitarse un rol propio | 422 | Un admin con dos roles puede cambiar de vista; uno con un solo rol se queda sin acceso |
| Baja de profesional | Si el usuario tiene rol `MEDICO`, `ENFERMERO` o `FARMACEUTA` en ese hospital, cancela todos los turnos `disponible` / `solicitado` / `en_espera` de ese profesional en ese hospital. Cada cancelación genera una notificación (`estado_turno` con `estado = 'cancelado'` y `observacion` aludiendo la baja). Los turnos ya `en_atencion`, `atendido` o `cancelado` no se tocan. | Mantiene historial pero libera la agenda. Notifica a pacientes que habían solicitado turno. |
| Baja lógica | Solo `usuario.fecha_baja = now()`. Los roles no se tocan | `authenticate` ya filtra por `fecha_baja`, y la operación es reversible |
| Reactivar | Verifica que el email y el documento sigan libres | Puede haber clungido otra persona con esos datos mientras estaba dado de baja |

**Once casos de test obligatorios** en `server/tests/usuario-service.test.ts`: alcance correcto, alcance incorrecto, rol no asignable, roles múltiples, alta de profesional con matrícula, alta sin matrícula, documento duplicado, auto-dar-de-baja, quitarse el propio rol, reactivación con email tomado, baja de profesional con turnos pendientes.

#### Bloque 4: cuenta propia

Dos endpoints en el módulo `auth`, que es donde vive `/me`.

```
PATCH /auth/password   { passwordActual, passwordNuevo, passwordConfirmacion }
PATCH /auth/perfil     { passwordActual, email, telefono }
```

Ambos exigen `passwordActual` verificado con argon2. En `/perfil`, el email es opcional pero si viene tiene que pasar `buscarPorEmailExcluyendo(idUsuario, email)` para no chocar consigo mismo, y devolver 409 si está tomado.

`PATCH /auth/password` al completar: pone `must_change_password = false` en `usuario`. La respuesta de `GET /auth/me` (y `signIn`) incluye este campo para que el cliente pueda mostrar el recordatorio.

Después de cualquiera de los dos, el service actualiza `fecha_actualizacion` y el cliente invalida `['auth','me']` para que el header refleje el cambio. El token no se toca: `jwt.ts` solo firma `sub`, así que la sesión sigue viva.

**No forzar re-login.** Sin Refresh Token ni versión de token no hay forma de invalidar el resto de las sesiones; simularlo cerrando la sesión actual sería engañoso.

#### Bloques 5 a 9 — cliente

**Bloque 5: base compartida, parte 1**

| Componente | Para qué |
| --- | --- |
| `components/ui/DataTable.tsx` | Grilla con columnas declarativas, `AsyncState` integrado y slot de acciones de fila |
| `components/ui/Modal.tsx` | Wrapper sobre `Modal` de HeroUI con el `AsyncState` y el footer de acciones |
| `components/ui/FormField.tsx` | Hoy el patrón `TextField > Label > Input > error` está copiado inline en cada form |
| `types/api.ts` | Agregar `Paginado<T>` |

`DataTable` reutiliza `components/dashboard/AsyncState.tsx`, que ya resuelve loading, error y vacío.

**Stories obligatorias:** `DataTable.stories.tsx`, `Modal.stories.tsx`, `FormField.stories.tsx`. Cada story cubre: estado por defecto, loading, error, vacío, y al menos una variante con props de acción.

**Bloque 6: base compartida, parte 2**

| Componente | Para qué |
| --- | --- |
| `components/ui/Select.tsx` | Selector de rol y hospital. Se apoya en el patrón de `Dropdown` de `UserMenu.tsx` |
| `components/ui/SearchField.tsx` | Filtro por nombre y email |
| `components/ui/Pagination.tsx` | Primera paginación del cliente |
| `components/ui/Toast.tsx` | `ToastProvider` + `useToast`. Mensajes de éxito y error |

Stories obligatorias: `Select.stories.tsx`, `SearchField.stories.tsx`, `Pagination.stories.tsx`, `Toast.stories.tsx`. Cada story cubre estados interactivos (abierto, con selección, vacío, error).

**Bloque 7: vistas y layout**

Es el bloque que más toca archivos existentes. Conviene hacerlo entero antes de la pantalla.

**`context/VistaContext.tsx`** — deriva las vistas de `session.roles`:

```typescript
type Vista = {
  idRol: string;
  nombre: string;
  idHospital: string | null;
};
```

Una `SessionRol` es exactamente una vista. El contexto expone `vistas`, `vistaActiva`, `setVistaActiva`, `esVistaStaff` y `cambiarVista(idRol)`, que además navega al home de esa vista.

Persistencia en `localStorage` bajo `curita.vista.activa` guardando el `idRol`, que es estable. Si el rol guardado ya no está en `session.roles` —porque un admin lo quitó—, cae a la primera vista disponible.

**`lib/landing.ts`** — deja de devolver un path fijo. Pasa a `resolveVistaInicial(session): Vista | null` y `homeDeVista(vista): string`. Reglas:

| Vista | Home |
| --- | --- |
| `SUPER_ADMIN` | `/dashboard` |
| `HOSPITAL_ADMIN`, `MEDICO`, `ENFERMERO`, `FARMACEUTA`, `RECEPCIONISTA`, `AUDITOR` | `/dashboard` |
| `PACIENTE` | `/portal` |

**Layout único.** `components/dashboard/DashboardLayout.tsx` pasa a ser el layout operativo del staff: sidebar con navegación filtrada por la vista activa, header con el `VistaSelector` y `children` en el `Outlet`.

**`VistaSelector`** — un `Dropdown` en el header. Se oculta si hay una sola vista. Cada ítem muestra `Rol · Hospital`; en el caso de los roles globales, solo el rol.

**`lib/dashboard-nav.ts`** — `NavItem` gana `roles: string[]`, y `Sidebar` filtra los grupos contra `vistaActiva.nombre`. Un rol sin ítems visibles no debe renderizar el grupo vacío.

**`routes/guards.tsx`** — `RequireArea area="dashboard"` deja de exigir `SUPER_ADMIN` global y pasa a exigir que haya al menos una vista de staff. `HospitalGuard` y `/portal/select` quedan sin uso: el selector de vistas los reemplaza. `PatientPortal` se queda para la vista `PACIENTE`.

**`routes/AppRoutes.tsx`** — se mantiene el prefijo `/dashboard/*` para no cambiar URLs ni enlaces ya escritos. Renombrarlo a `/app/*` es un cambio de una línea en `AppRoutes` y en `NAV_GROUPS` si más adelante se quiere.

**Bloque 8: pantalla de usuarios**

`GET /hospitales` lo consume el `HospitalScopeSelect` del header de la sección, no un estado global: el `hospitalId` activo vive en la URL como query param, así que el listado es compartible y el back del navegador funciona.

| Archivo | Contenido |
| --- | --- |
| `types/usuario.ts` | `Usuario`, `UsuarioDetalle`, `UsuarioRol`, `ListarUsuariosQuery`, `CrearUsuarioRequest`, `ActualizarUsuarioRequest`, `AgregarRolRequest` |
| `services/usuario.service.ts` | `listar`, `obtener`, `crear`, `actualizar`, `agregarRol`, `quitarRol`, `darDeBaja`, `reactivar` |
| `services/hospital.service.ts` | `listar` |
| `hooks/useUsuarios.ts` | Query con `enabled: Boolean(hospitalId)` |
| `hooks/useUsuariosMutations.ts` | Mutations con invalidación de `['usuarios']` |
| `pages/dashboard/Usuarios.tsx` | Composición |
| `components/usuarios/*` | `UsuariosTable`, `UsuarioFormModal`, `UsuarioRolesModal`, `BajaConfirmModal` |

**Alta.** El formulario pide los datos de `persona` más email, contraseña, confirmación, roles y, si algún rol es profesional, `numeroMatricula`. `sexo` es `NOT NULL` sin default (`persona.ts:23`), así que el formulario lo exige. `numeroDocumento` se manda como string y el backend responde 422 con mensaje de campo si no parsea.

**El super admin ve `SUPER_ADMIN` y `PACIENTE` en el catálogo asignable** (plan 017). Un actor no global no ve ninguno de los dos: el backend también rechaza la asignación. El admin de hospital **sí ve `HOSPITAL_ADMIN`** (puede crear otro admin de su mismo hospital).

**Stories obligatorias:** `UsuariosTable.stories.tsx`, `UsuarioFormModal.stories.tsx`, `UsuarioRolesModal.stories.tsx`, `BajaConfirmModal.stories.tsx`. Cada story cubre: formulario vacío, con datos precargados (edición), validación de errores, y estados de loading/submit.

**Bloque 9: `/cuenta`**

Ruta `/cuenta`, accessible desde cualquier vista, con dos formularios: perfil (email y teléfono) y contraseña (actual, nueva, confirmación). Ambos exigen la clave actual, muestran el error del server con el `ApiError.details` ya mapeado a campos, y un `Toast` al completar.

**Recordatorio `must_change_password`.** Si `session.usuario.must_change_password === true` (viene de `GET /auth/me`), la pantalla muestra un banner persistente no descartable: *"Es obligatorio cambiar tu contraseña inicial. Hacé click en la pestaña Seguridad."* El banner desaparece solo cuando el usuario completa `PATCH /auth/password` (el service pone `must_change_password = false` y el cliente invalida `['auth','me']`).

**Stories obligatorias:** `CuentaPage.stories.tsx`, `PerfilForm.stories.tsx`, `PasswordForm.stories.tsx`, `MustChangePasswordBanner.stories.tsx`. Cubren: formulario perfil con/sin email tomado, formulario password con coincidencia/no coincidencia, banner visible/oculto.

---

### Bloques 10 y 11 — seeds de catálogos y Tab "Roles y permisos"

Estos dos bloques.atacan el mismo hueco: `permiso` y `permiso_rol` están en el schema desde `0000` y nunca se sembraron, así que `GET /auth/me` devuelve `permisos: []` siempre y no hay nada que gestionar. El Bloque 10 llena los catálogos vacíos (empezando por `permiso`), el Bloque 11 los vuelve gestionables desde la UI.

#### Bloque 10: seeds de catálogos

`db/seed.ts` hoy inserta solo `hospital`. Se le agregan los catálogos que están en cero. **El alcance es "catálogo de referencia", no "dato de negocio"**: se siembra lo que la app necesita para tener sentido y no se siembra nada que represente la operación diaria de un hospital.

**Lo que no se siembra, y por qué:**

| Tabla | Motivo |
| --- | --- |
| `turno`, `visita`, `receta`, `lote`, `retiro`, `estudio`, `estado_turno`, `estado_lote`, `estado_receta`, `estado_estudio`, `medico_especialidad` | Transaccionales o entidades débiles con padre obligatorio. Crear un turno de ejemplo es inventar una atención médica |
| `persona`, `usuario`, `usuario_rol`, `profesional`, `medico`, `enfermero`, `farmaceuta`, `paciente` | Datos de negocio, no catálogo: los siembra el Bloque 12, que crea un usuario por rol |
| `usuario_permiso` | Sin método de escritura y sin uso: el Bloque 11 sigue autorizando por rol |

`medico_especialidad` sigue fuera aunque sus padres ya estén sembrados: el médico de demostración queda sin especialidad a propósito, porque elegirle una es inventar un dato clínico que el catálogo no implica.

**Los archivos quedan separados por dominio** en `db/seeds/`, no todo en un `seed.ts` de 800 líneas:

```
server/src/db/seeds/
  catalogo.ts      # especialidad, condicion, principio_activo, excipiente
  farmacia.ts      # farmaco, farmaco_pa, farmaco_ex, contraindicado_en/con
  permisos.ts      # permiso + permiso_rol
  consultorios.ts  # consultorio por hospital (necesita resolver ids reales)
  usuarios.ts      # persona, usuario, usuario_rol y subtipos (Bloque 12)
```

Cada módulo exporta sus datos como `satisfies`-tipados, y `seed.ts` los corre en orden respetando las FK: primero `hospital` (ya existe), después los catálogos sin FK, después las tablas puente, y al final las que dependen de ids resueltos (`permiso_rol` necesita `rol.nombre → rol.id`, que se resuelven con un `select` porque los ids son `gen_random_uuid()`).

**Idempotencia.** La strategy es `onConflictDoNothing` contra la constraint que corresponda: `nombre` único en `permiso`, índice parcial activo en `especialidad`/`condicion`/`farmaco_pa`/`farmaco_ex`/`contraindicado_*`, y `permiso_rol` por su PK compuesta `(id_permiso, id_rol)`. Correr `db:seed` dos veces no duplica ni falla.

**Tres tablas no tienen índice único y necesitan un filtro previo.** `principio_activo`, `excipiente` y `farmaco` solo tienen PK `id`, así que `onConflictDoNothing` no evita nada y cada corrida duplicaría el catálogo. Se filtran contra lo que ya está en base por su clave natural (`nombre_generico`, `nombre_comercial`) con un helper `sinRepetir()`. Agregar los índices faltantes al schema es el arreglo de fondo, pero es un cambio de modelo que no entra en este bloque.

`consultorio` es el cuarto caso sin `onConflict`: su unicidad `(id_hospital, numero)` está sobre columnas generadas, así que se resuelven los ids de hospital con un `select` y se inserta solo lo que falta.

**Permisos: el catálogo que se siembra.** La convención de nombres es `MODULO.recurso` en minúsculas, y el módulo es el prefijo antes del punto. Eso permite al cliente agrupar la matriz por módulo sin que el backend mande nada agrupado:

| Módulo | Permisos |
| --- | --- |
| `usuarios` | `usuarios.ver`, `usuarios.crear`, `usuarios.editar`, `usuarios.dar_de_baja`, `usuarios.gestionar_roles` |
| `hospitales` | `hospitales.ver`, `hospitales.crear`, `hospitales.editar` |
| `roles` | `roles.ver`, `roles.gestionar_permisos` |
| `turnos` | `turnos.ver`, `turnos.gestionar`, `turnos.cancelar` |
| `estudios` | `estudios.ver`, `estudios.gestionar` |
| `farmacos` | `farmacos.ver`, `farmacos.gestionar` |
| `lotes` | `lotes.ver`, `lotes.recibir`, `lotes.despachar`, `lotes.dar_de_baja` |
| `pacientes` | `pacientes.ver`, `pacientes.gestionar` |
| `profesionales` | `profesionales.ver`, `profesionales.gestionar` |
| `auditoria` | `auditoria.ver` |

**Las asignaciones `permiso_rol` iniciales** reproducen lo que cada rol ya puede hacer por la autorización por rol, para que el catálogo no contradiga el comportamiento real: `SUPER_ADMIN` se lleva todo; `HOSPITAL_ADMIN` todo menos `hospitales.*` y `roles.gestionar_permisos`; `AUDITOR` solo lectura; `PACIENTE` solo `pacientes.ver`.

#### Bloque 11: Tab "Roles y permisos"

La ruta `/dashboard/roles` hoy es un `SectionPlaceholder`, aunque el item del sidebar ya existe en `lib/dashboard-nav.ts` para `SUPER_ADMIN` y `HOSPITAL_ADMIN`. El bloque la convierte en una pantalla con dos tabs.

**Decisión central: no se crea el catálogo de permisos desde la UI.** `permiso` describe qué se puede hacer en el sistema; es código que se siembra y se revisa en el diff. Si `POST /permisos` existiera, un `HOSPITAL_ADMIN` podría inventarse un permiso y otro usuario podría usarlo, y el catálogo dejaría de corresponder con el código. Lo que se gestiona es **qué roles tienen cuáles permisos**.

| Tab | Contenido |
| --- | --- |
| **Roles** | Tabla de roles con `nombre`, `descripcion`, cantidad de permisos y acción "Permisos", que abre un modal con la matriz |
| **Permisos** | Catálogo completo, **solo lectura**: cada permiso con su descripción y en qué roles está asignado |

**Endpoints (3, todos globales, sin hospital):**

| Método | Ruta | Rol | Respuesta |
| --- | --- | --- | --- |
| `GET` | `/roles` | `SUPER_ADMIN`, `HOSPITAL_ADMIN` | `{ items: RolConPermisos[] }` |
| `GET` | `/permisos` | `SUPER_ADMIN`, `HOSPITAL_ADMIN` | `{ items: Permiso[] }` |
| `PUT` | `/roles/:id/permisos` | `SUPER_ADMIN` global | 204 |

`RolConPermisos` trae los permisos como **nombres**, no ids, porque es lo que el cliente muestra y lo que `GET /auth/me` ya expone en `permisos`. La escritura sí viaja por id.

**Por qué solo el `SUPER_ADMIN` global escribe.** `permiso_rol` no tiene `id_hospital`: es una tabla global. Un `HOSPITAL_ADMIN` que pudiera editar la matriz cambiaría los permisos de todos los hospitales del sistema. Que lea y no escriba es el límite correcto, y se implementa con dos middlewares distintos, no con un check adentro del service.

**`PUT /roles/:id/permisos` es reemplazo, no delta.** El body manda el conjunto completo de ids y el service calcula la diferencia en una transacción: `UPDATE permiso_rol SET fecha_baja = now()` para los que salen, `UPDATE ... SET fecha_baja = NULL` para los que vuelven, `INSERT` para los nuevos. Es idempotente y no depende de que el cliente mande la diferencia correcta.

**Cliente.** Reusa el `Tabs` de `/cuenta` y el `Modal` de `src/components/ui/`:

| Archivo | Contenido |
| --- | --- |
| `types/permiso.ts` | `Permiso`, `RolConPermisos`, `ReemplazarPermisosRequest` |
| `services/permiso.service.ts` | `listarRoles`, `listarPermisos`, `reemplazarPermisos` |
| `hooks/usePermisos.ts` | Queries de roles y permisos + mutation con invalidación |
| `pages/dashboard/Roles.tsx` | Composición con los dos tabs |
| `components/roles/RolesTable.tsx` | Tabla de roles |
| `components/roles/RolPermisosModal.tsx` | Matriz de permisos del rol, agrupada por módulo, con buscador |
| `components/roles/PermisosTable.tsx` | Catálogo de solo lectura |

El modal agrupa por el prefijo antes del `.` del nombre del permiso y muestra, por módulo, un interruptor "todos" que marca o desmarca el grupo entero. `HOSPITAL_ADMIN` ve la pantalla y el modal en lectura: los chips no se pueden tocar y el botón guardar no se renderiza.

**Stories obligatorias:** `RolesPage.stories.tsx`, `RolesTable.stories.tsx`, `RolPermisosModal.stories.tsx`, `PermisosTable.stories.tsx`.

**Efecto colateral aceptado:** después del Bloque 10, `GET /auth/me` deja de devolver `permisos: []`. Ningún middleware los consulta y el cliente no los usa para gating (`lib/dashboard-nav.ts` y `routes/guards.tsx` filtran por rol), asi que el comportamiento de acceso no cambia. Lo que cambia es que la matriz refleje la realidad.

### Bloque 12 — seed de usuarios de demostración

El Bloque 10 dejó estas tablas explícitamente fuera, con el motivo de que "son datos reales, no catálogo". Ese criterio era correcto para los catálogos pero dejó un hueco acá: **sin un usuario por rol no hay forma de verificar la autorización**, y el único admin global del sistema se crea por registro (`runSeedSuperAdmin` solo le asigna el rol a quien ya se registró), así que no se podía reconstruir un entorno de pruebas desde cero. Este bloque invierte esa decisión y documenta por qué.

**Las ocho cuentas.** Una por rol, todas con la misma password de demostración y con `must_change_password = false`, para que entrar a una vista no requiera un paso extra:

| Rol | Email | Nombre | Documento | Alcance | Matrícula |
| --- | --- | --- | --- | --- | --- |
| `SUPER_ADMIN` | `admin@curita.com` | Administrador Curita | `30000000` | global | — |
| `HOSPITAL_ADMIN` | `admin-hospital@curita.com` | Elena Giménez | `90000001` | hospital | — |
| `MEDICO` | `medico@curita.com` | Diego Ramírez | `90000002` | hospital | `MP-90001` |
| `ENFERMERO` | `enfermero@curita.com` | Lucía Paredes | `90000003` | hospital | `LE-90002` |
| `FARMACEUTA` | `farmaceuta@curita.com` | Bruno Chávez | `90000004` | hospital | `COL-90003` |
| `RECEPCIONISTA` | `recepcionista@curita.com` | Paula Noguera | `90000005` | hospital | — |
| `AUDITOR` | `auditor@curita.com` | Héctor Salas | `90000006` | global | — |
| `PACIENTE` | `paciente@curita.com` | Ana Destéfano | `90000007` | global | — |

**El super admin no es una cuenta nueva.** `admin@curita.com` ya existe (registro + `runSeedSuperAdmin`), así que el seed no crea un segundo admin global: le alinea la password del seed y le baja `must_change_password`, y se asegura su asignación de rol. Los datos personales declarados son los que ya tiene, así que una base reseteada reconstruye la misma persona.

**Alcance: tres globales y cinco de hospital.** `SUPER_ADMIN`, `AUDITOR` y `PACIENTE` van con `id_hospital = NULL`; los otros cinco en el primer hospital de `HOSPITALES_SEED`. Es la misma división que usa la autorización: el auditor es de solo lectura y no opera en un hospital (de hecho `GET /usuarios` solo lo admiten `SUPER_ADMIN` y `HOSPITAL_ADMIN`, así que su permiso `usuarios.ver` es de catálogo), y el paciente es el único rol que entra al port, que no se ata a un hospital. Los cinco de hospital quedan juntos para que la pantalla de gestión de usuarios muestre una plantilla completa.

**Los profesionales cuelgan de `profesional`.** `MEDICO`, `ENFERMERO` y `FARMACEUTA` necesitan la fila en `profesional` más la de su subtipo con `numero_matricula`, que tiene índice único parcial entre activos. `PACIENTE` necesita la fila en `paciente`. `medico_especialidad` sigue sin sembrarse: elegirle una especialidad al médico de demostración sería inventar un dato clínico.

**La clave natural es `lower(persona.email)`.** Es el único índice único que permite reconocer una cuenta sembrada sin depender de ids `gen_random_uuid()`, y como es sobre `lower()` el seed busca con el mismo `lower()`. Los documentos se reservan en el bloque `90000001-90000007` porque las altas manuales usan `1xxxxxxx` y `3xxxxxxx`.

**Idempotencia con restauración, no con `INSERT OR IGNORE`.** Contra la constraint real no alcanza: `usuario_rol` solo tiene índice único **parcial** (activo), y `medico`/`enfermero`/`farmaceuta` también. Un alta repetida no compite contra nada. Así que por usuario el seed:

1. Inserta la `persona` con `onConflictDoNothing` y, si no entró, la resuelve por `lower(email)`.
2. Crea el `usuario` si falta; si existe, lo reactiva y le realinea la password **solo si hace falta**.
3. Inserta el subtipo profesional o de paciente si falta; si está dado de baja, lo reactiva.
4. Restaura la asignación de rol si la encuentra dada de baja; si no hay fila, la inserta.

Una fila activa que ya está bien no genera write, así que la segunda corrida reports 0 escrituras. El paso 2 necesita saber si la password ya es la del seed, y como argon2 es salado el hash guardado nunca es igual al recién generado: hay que **verificarlo**, no compararlo.

**`persona` es la única tabla que no se actualiza si ya existe.** Sus datos son los que se cargaron a mano (el super admin viene del registro) y sobreescribirlos sería destructivo. El seed es autoritativo sobre `usuario`, subtipos y rol, no sobre la identidad.

**Cada usuario corre en su propia transacción.** Si uno falla —un documento que ya existe, una matrícula ocupada— el error se reporta con `console.warn` y el seed sigue con los demás. Un único `try` global dejaría cuentas a medias y la clave natural las saltaría en la corrida siguiente, sin saber nunca que quedaron incompletas.

**Efecto colateral aceptado:** la password de `admin@curita.com` pasa a ser la del seed, así que la que se usaba para las pruebas manuales deja de servir. El login sigue funcionando (el JWT es `sub`-based, no chequea password) y `must_change_password` queda en `false`.

**Riesgo de seguridad:** `PASSWORD_SEED` está en el código y las ocho cuentas quedan activas. Es un seed de desarrollo; en cualquier otro entorno hay que cambiar la constante o no correr el seed.

**Tests:** `server/tests/seed-data.test.ts` cubre que haya exactamente un usuario por rol, que emails y documentos sean únicos, que los emails estén en minúsculas (el índice es sobre `lower()`), que los profesionales tengan subtipo y matrícula y solo ellos, que el alcance global coincida con la división de arriba, y que todo respete los `varchar` y los enums de `persona`.

---

## Global Constraints

- Layered: `routes → controllers → services → repositories → db`. Ningún import de Express en services ni repositories.
- ESM con extensión `.js` en imports relativos de `server`.
- Comentarios de código en español, sin tildes.
- Sin `npm run db:push`. Solo `db:generate`, revisión manual del SQL y `db:migrate`.
- Los tests del server usan fakes, no base real. Todo método nuevo de repository entra en `server/tests/repositories.test.ts`.
- Los errores usan `AppError` con `code` en snake_case en mayúsculas, como el resto.
- Todo endpoint nuevo se registra en `docs/models/` si cambia el modelo. Este bloque solo agrega una fila de seed y una columna, así que alcanza con la nota en el plan.
- **Cada componente UI nuevo tiene su `.stories.tsx` en `src/stories/`** siguiendo el patrón existente (`meta` con `tags: ['autodocs']`, `StoryObj`, `args`/`render`). Sin story no se considera completo.

## Review Focus

1. **¿El service re-valida el alcance del hospital, o confía en el middleware?** Es el punto de seguridad del bloque. `permitirAlcanceGlobal` deja pasar; el service tiene que decidir.
2. **¿`POST /usuarios` corre todo dentro de una transacción?** Hasta cinco inserts. Un fallo a mitad deja una persona huérfana sin usuario.
3. **¿La baja lógica revierte los roles?** Si los toca, reactivar deja al usuario sin acceso. La decisión es no tocarlos.
4. **¿El catálogo de roles asignables está hardcodeado en un solo lugar?** Tiene que ser una constante del módulo, no repetido en el schema Zod, el service y el catálogo del cliente.
5. **¿La vista activa sobrevive a un refresh y a un cambio de rol del lado del server?** Si el `idRol` guardado ya no existe, tiene que caer a la primera vista sin romper.
6. **¿`numeroDocumento` llega como string y el error de parseo es un 422 con mensaje?** El `bigint` con `mode: 'number'` no acepta cualquier valor.
7. **¿La baja de profesional cancela turnos pendientes y notifica?** Verificar que los turnos en estados terminales no se tocan y que la notificación queda en `estado_turno` con `observacion` clara.
8. **¿`must_change_password` se pone en `false` solo tras cambio real de password?** No tras edición de perfil, y el banner desaparece solo con invalidación de `['auth','me']`.
9. **¿Todas las stories cubren los estados requeridos?** Cada componente tiene su story con: default, loading, error, vacío, y variante con props.
10. **¿`db:seed` es idempotente y no siembra datos clínicos?** Correrlo dos veces no puede duplicar ni reventar una constraint, y ninguna tabla transaccional puede aparecer en los seeds.
11. **¿Un `HOSPITAL_ADMIN` puede escribir en la matriz de permisos?** No. `PUT /roles/:id/permisos` exige `SUPER_ADMIN` **global**, porque `permiso_rol` es una tabla sin `id_hospital` y el cambio es global para todos los hospitales.
12. **¿El reemplazo de permisos es una transacción?** `PUT /roles/:id/permisos` hace baja de los que salen, alta de los que entran y restauración de los que vuelven. A mitad de camino el rol no puede quedar con permisos que nadie pidió.
13. **¿El seed de usuarios pisa datos de alguien?** No: `persona` es insert-only, y sobre `usuario`, subtipos y rol solo escribe cuando el estado difiere. Una cuenta dada de baja se restaura, pero una activa y correcta no se toca.
14. **¿Una corrida del seed puede dejar cuentas a medias?** Cada usuario va en su propia transacción y un fallo se reporta con `console.warn` sin cortar el resto. Si no, la clave natural saltaría la cuenta incompleta en la corrida siguiente sin avisar.

## Self-review

| Requisito del usuario | Dónde se resuelve |
| --- | --- |
| Alta de usuarios Medico, Farmaceuta, Recepcion, Etc | Bloque 3, `POST /usuarios` |
| Gestión: baja, modificación de datos y permisos | Bloques 3 y 4, con roles como mecanismo de permisos |
| Seeds de las tablas que no tienen | Bloque 10, `db/seeds/*` |
| Tab de gestión de roles y permisos | Bloque 11, `pages/dashboard/Roles.tsx` |
| Solo `SUPER_ADMIN` accede, y a cualquier hospital | Bloque 1, `permitirAlcanceGlobal` + Bloque 2, `GET /hospitales` |
| `ADMIN_HOSPITAL` da de alta usuarios de su hospital (incluye crear otro admin) | Bloque 3, regla de alcance |
| Rol por defecto y acceso a su interfaz según permisos | Bloques 3 y 7 |
| Varios roles con selector de vistas | Bloque 7, `VistaContext` |
| Cambio de contraseña en configuración | Bloque 4, `PATCH /auth/password` + Bloque 9, `/cuenta` |
| Edición de otros datos propios | Bloque 4, `PATCH /auth/perfil` (email y teléfono) |
| `must_change_password` al crear + recordatorio persistente | Bloque 1 (migración) + Bloque 4 (service) + Bloque 9 (banner) |
| `permitirAlcanceGlobal: true` en los 7 dominios | Bloque 1, edición de `*dependencies.ts` |
| Baja de profesional cancela turnos pendientes con notificación | Bloque 3, regla de baja de profesional |
| Stories de todos los componentes UI nuevos | Bloques 5, 6, 8, 9 |
