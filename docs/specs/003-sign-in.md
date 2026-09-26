# 003 — Inicio de sesión (sign-in)

## Contexto

Curita es un monorepo con frontend web (`client`), API HTTP (`server`) y app
Android (`native`) que comparten contrato de API e identidad visual. Las historias
001 (registro) y 002 (roles base) dejaron preparadas las cuentas:

- 001 crea `persona` + `usuario` y hashea la contraseña con argon2id.
- 002 siembra el catálogo de roles, asigna `PACIENTE` global y crea la fila
  `paciente` en el registro.

Falta el ciclo de autenticación: iniciar sesión, mantener la sesión, identificar
al usuario autenticado, redirigir según rol y contexto hospitalario, proteger los
recursos y cerrar sesión. Esta spec cubre la historia **003 - sign-in**.

Esta spec **no modifica el esquema**. El único estado de cuenta hoy es
`usuario.fecha_baja`; una cuenta dada de baja y una cuenta deshabilitada se
representan por igual con `fecha_baja` no nula, y ambas quedan inactivas (ver
Decisión D2).

## Objetivo

Permitir que un usuario registrado inicie sesión con su correo y contraseña,
obtenga un token de acceso (JWT) que identifique su sesión, consulte su contexto
(usuario, persona, roles, permisos y hospitales) y acceda a un área protegida
acorde a su rol, validando la autorización en el backend en cada solicitud.

## Historia de usuario

> **Como** usuario registrado,
> **quiero** iniciar sesión utilizando mis credenciales,
> **para** acceder de forma segura a las funcionalidades del sistema
> correspondientes a mi cuenta, rol, permisos y contexto de acceso.

## Alcance

**Incluido**

- API `POST /auth/sign-in` y `GET /auth/me` en `server` con arquitectura layered.
- Emisión y verificación de JWT (HS256) con `jose`.
- Middlewares reutilizables `requireAuth`, `requireRole` y `requireHospitalAccess`.
- Resolución de roles, permisos y hospitales accesibles del usuario autenticado.
- Página de inicio de sesión real en `/auth/sign-in` en `client`.
- Contexto de sesión (`AuthContext`), guards de ruta y resolución de landing por
  rol/contexto.
- Cierre de sesión en el cliente.
- Placeholders de las áreas protegidas (`/portal`, `/portal/{hospital-id}`,
  `/dashboard`, selector de hospital y `/sin-acceso`).

**Fuera de alcance (non-goals)**

- Implementación en `native`.
- Refresh tokens, rotación de tokens y invalidación server-side del JWT.
- Catálogo de permisos, mapeo `permiso_rol` y CRUD de roles/permisos/hospitales
  (historia 004). 003 implementa la **resolución** de permisos, que con el
  catálogo vacío devuelve `[]`.
- Funcionalidades reales dentro de `/portal`, `/portal/{hospital-id}` y
  `/dashboard` (son placeholders en 003).
- Recuperación de contraseña, verificación de correo y alta de usuarios.
- Cambios de esquema o migraciones de base de datos.

## Criterios de aceptación

### CA01 — Acceso al inicio de sesión

- El sistema debe proporcionar una opción para iniciar sesión.
- La opción debe dirigir al usuario a `/auth/sign-in`.
- `/auth/sign-in` debe ser accesible para usuarios no autenticados.

### CA02 — Ingreso de credenciales

- El sistema debe permitir ingresar un correo electrónico.
- El sistema debe permitir ingresar una contraseña.
- El sistema debe validar que los campos obligatorios hayan sido completados.
- El sistema no debe intentar autenticar al usuario cuando existan campos
  obligatorios incompletos.

### CA03 — Validación de credenciales

- El sistema debe verificar que exista un Usuario asociado al correo electrónico
  ingresado.
- El sistema debe verificar que la contraseña ingresada sea válida.
- El sistema debe rechazar el acceso cuando las credenciales no sean válidas.
- El sistema no debe revelar si el correo electrónico existe cuando las
  credenciales sean incorrectas.

### CA04 — Estado de la cuenta

- El sistema debe verificar que la cuenta del Usuario se encuentre habilitada.
- El sistema debe impedir el inicio de sesión de un Usuario cuya cuenta se
  encuentre dada de baja o deshabilitada.
- El sistema no debe establecer una sesión de acceso para usuarios que no se
  encuentren habilitados.
- La cuenta inactiva se representa con `usuario.fecha_baja` no nula.

### CA05 — Autenticación exitosa

- Cuando las credenciales sean válidas y la cuenta se encuentre habilitada, el
  sistema debe autenticar al usuario.
- El sistema debe emitir un token de acceso (JWT) para el usuario.
- El token debe identificar al usuario autenticado en las solicitudes posteriores.
- El token debe tener una vigencia de 8 horas.
- La sesión debe mantenerse vigente hasta la expiración del token o el cierre de
  sesión.

### CA06 — Identificación del usuario autenticado

- El sistema debe permitir identificar el Usuario asociado a la sesión
  autenticada.
- El sistema debe permitir obtener la Persona asociada al Usuario.
- El sistema debe identificar los roles asociados al Usuario autenticado.
- El sistema debe identificar los permisos correspondientes a dichos roles.
- El sistema debe identificar el contexto hospitalario correspondiente cuando el
  rol del Usuario requiera operar dentro de un hospital.

### CA07 — Consulta del usuario autenticado

- El sistema debe proporcionar una operación para consultar la información del
  usuario autenticado a partir de la sesión vigente (`GET /auth/me`).
- La operación debe devolver, como mínimo, el Usuario, la Persona asociada, los
  roles y los permisos correspondientes.
- La operación debe permitir identificar el o los hospitales a los que el Usuario
  tenga acceso cuando corresponda.
- La operación no debe requerir que el Usuario vuelva a proporcionar sus
  credenciales.

### CA08 — Redirección según rol y contexto

- Luego de una autenticación exitosa, el sistema debe redirigir al Usuario de
  acuerdo con su rol:
  - rol `PACIENTE` → `/portal`
  - rol `MEDICO` → `/portal/{hospital-id}`
  - rol `HOSPITAL_ADMIN` → `/portal/{hospital-id}`
  - rol `SUPER_ADMIN` → `/dashboard`
- El sistema no debe incluir el nombre del rol en la URL del portal hospitalario.
- El destino se resuelve en el frontend a partir de `GET /auth/me` (ver
  Decisión D5).

### CA09 — Contexto hospitalario

- El sistema debe determinar el `hospital-id` correspondiente al Usuario antes de
  redirigir a `/portal/{hospital-id}`.
- El `hospital-id` debe corresponder a un hospital al que el Usuario tenga acceso.
- El sistema debe impedir que un Usuario acceda a un hospital al que no se
  encuentre asociado.
- El sistema debe validar el acceso al hospital independientemente de la URL
  proporcionada por el cliente.
- Un Usuario no debe obtener acceso a un hospital simplemente modificando
  manualmente el `hospital-id` de la URL.
- Si el Usuario tiene acceso a más de un hospital, el sistema debe ofrecer un
  selector (`/portal/select`) en lugar de asumir uno.

### CA10 — Autorización mediante roles y permisos

- El rol del Usuario debe determinar el área general del sistema a la que puede
  acceder.
- Los permisos asociados al Usuario deben determinar las funcionalidades que
  puede ejecutar dentro de dicha área.
- El sistema no debe permitir que un Usuario ejecute operaciones para las cuales
  no posea los permisos correspondientes.
- La autorización de las operaciones protegidas debe ser validada en el backend.
- Las restricciones de acceso no deben depender únicamente de las validaciones
  realizadas en el frontend.

### CA11 — Protección de recursos

- El sistema debe requerir una sesión autenticada para acceder a cualquier
  funcionalidad protegida.
- Si un usuario no autenticado intenta acceder a una funcionalidad protegida, el
  backend debe rechazar la solicitud con `401 UNAUTHENTICATED`.
- Las solicitudes realizadas sin una sesión válida deben recibir una respuesta
  indicando que se requiere autenticación.
- El frontend debe redirigir al usuario no autenticado hacia `/auth/sign-in`.
- La protección de las funcionalidades no debe depender únicamente de las
  validaciones realizadas en el frontend.

### CA12 — Manejo de errores

- Si las credenciales son inválidas, el sistema debe informar que el inicio de
  sesión no pudo realizarse.
- El mensaje de error no debe indicar si el problema corresponde al correo
  electrónico o a la contraseña.
- El sistema no debe exponer información sensible durante el proceso de
  autenticación.
- El sistema no debe proporcionar información que permita determinar si un correo
  electrónico se encuentra registrado, ni si la cuenta está inactiva.
- El sistema no debe filtrar la existencia del correo por diferencias de tiempo
  (verificación dummy de hash).

### CA13 — Cierre de sesión

- El Usuario autenticado debe disponer de una opción para cerrar sesión.
- Al cerrar sesión, el sistema debe finalizar la sesión correspondiente en el
  cliente (eliminar el token y el estado de sesión).
- Luego de cerrar sesión, el Usuario no debe poder acceder a funcionalidades que
  requieran autenticación.
- Si el Usuario intenta acceder nuevamente a una funcionalidad protegida después
  de cerrar sesión, el sistema debe requerir una nueva autenticación.

## Arquitectura — server

Se respeta el layering objetivo (`routes → controllers → services →
repositories → db`) y la estructura existente del módulo `auth`. No se importa
Express en `services`/`repositories`.

```
server/src/
  env.ts                              # + JWT_SECRET, JWT_EXPIRES_IN
  app.ts                              # monta requireAuth en rutas protegidas
  lib/
    jwt.ts                            # firmar / verificar JWT (jose, HS256)
    http-error.ts                     # (existente) AppError
  middleware/
    authenticate.ts                   # requireAuth
    authorize.ts                      # requireRole, requireHospitalAccess
    error-handler.ts                  # mensaje 500 genérico neutral
  modules/
    auth/
      auth.routes.ts                  # + POST /sign-in, GET /me
      auth.controller.ts              # + signIn, me
      auth.service.ts                 # + signIn, getSession
      auth.schemas.ts                 # + signInSchema
      auth.dependencies.ts            # + jwt, repos de gestión
    usuario/
      usuario.repository.ts           # + buscarPorEmailConCredenciales, buscarActivoPorId
      usuarioRol.repository.ts        # + listarAsignacionesActivas
      usuarioPermiso.repository.ts    # + listarPermisosDirectosActivos
    hospital/
      hospital.repository.ts          # nuevo: listarAccesiblesPorUsuario
    permiso/
      permiso.repository.ts           # nuevo: listarNombresPorRoles
```

- Los repositorios reciben el `Executor` (`db` o `tx`) como parámetro, igual que
  en 001/002.
- El service `AuthService` suma `signIn(input)` y `getSession(usuarioId)`. El
  `signIn` no abre transacción (solo lectura + verificación de hash).
- Los middlewares se construyen por inyección
  (`createAuthenticate({ jwt, usuarioRepository })`) para no acoplar Express a
  los repositorios y poder testearlos con dobles.
- `error-handler.ts` generaliza el mensaje de `500` a
  `"No se pudo completar la operación."` (hoy dice "…el registro.", propio de
  001). Se actualiza el test existente que lo verifica.

### Inyección de dependencias

`auth.dependencies.ts` amplía lo existente:

- `jwtTokenService` (implementación real de `lib/jwt.ts`).
- `usuarioRepository` de lectura (alta de `buscarPorEmailConCredenciales` y
  `buscarActivoPorId`).
- `usuarioRolRepository`, `hospitalRepository`, `permisoRepository`,
  `usuarioPermisoRepository` de lectura para `getSession`.

`createApp` recibe además `authenticate` (middleware) para montar `GET /auth/me`
protegido, manteniendo la posibilidad de inyectar dobles en tests.

## Modelo de sesión (JWT)

- **Algoritmo:** HS256 (`jose`), secreto `JWT_SECRET`.
- **Claims:** `sub` (id del `usuario`), `iat`, `exp`. No se incluyen roles,
  permisos ni hospitales: se resuelven por consulta a la base en cada uso, de
  modo que un cambio de asignaciones no quede "congelado" en el token.
- **Vigencia:** `JWT_EXPIRES_IN` (default `8h`), expuesta al cliente como
  `expiresIn` en segundos.
- **Almacenamiento (client):** `localStorage` bajo la clave
  `curita.auth.token`. `apiFetch` agrega `Authorization: Bearer <token>`.
- **Revalidación por request (CA04):** `requireAuth` no confía solo en el token;
  verifica la firma y luego carga el usuario por `sub` confirmando
  `fecha_baja IS NULL`. Si el usuario no existe o está inactivo → `401`.
- **Cierre de sesión (CA13):** el cliente elimina el token y limpia el estado.
  No hay endpoint de sign-out ni invalidación server-side (ver Decisión D3).

## Contrato de API

Envelope de error uniforme (igual que 001/002):
`{ "error": { "code", "message", "details?" } }`.

### `POST /auth/sign-in`

Request `application/json`:

```json
{ "email": "ana@example.com", "password": "secreto123" }
```

Respuesta `200 OK`:

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…",
  "tokenType": "Bearer",
  "expiresIn": 28800
}
```

Errores:

| Status | `code`                | Cuándo                                                        |
| ------ | --------------------- | ------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`    | Campos faltantes o inválidos (`details` por campo)            |
| 401    | `INVALID_CREDENTIALS` | Email inexistente, contraseña incorrecta o cuenta inactiva     |
| 500    | `INTERNAL_ERROR`      | Falla inesperada; mensaje genérico sin detalles                |

El `401 INVALID_CREDENTIALS` es idéntico para los tres motivos (CA12): no se
distingue email de contraseña ni se revela el estado de la cuenta. Ante email
inexistente se ejecuta una verificación argon2 dummy sobre un hash fijo para
igualar el tiempo de respuesta.

### `GET /auth/me`

Requiere `Authorization: Bearer <token>`.

Respuesta `200 OK`:

```json
{
  "usuario": { "id": "u-1", "personaId": "p-1" },
  "persona": {
    "id": "p-1",
    "nombre": "Ana",
    "apellido": "Pérez",
    "email": "ana@example.com"
  },
  "roles": [{ "id": "r-1", "nombre": "PACIENTE", "idHospital": null }],
  "permisos": [],
  "hospitales": [{ "id": "h-1", "nombre": "Hospital Neuquén", "roles": ["MEDICO"] }]
}
```

- `roles`: asignaciones activas del usuario (globales y por hospital), con
  `idHospital` nulo cuando son globales.
- `permisos`: nombres únicos de permisos activos (de roles y directos). Con el
  catálogo vacío de 004 devuelve `[]`.
- `hospitales`: hospitales con al menos una asignación activa del usuario, con
  los roles que desempeña allí.
- Nunca incluye `password` ni `password_hash`.

Errores:

| Status | `code`             | Cuándo                                             |
| ------ | ------------------ | -------------------------------------------------- |
| 401    | `UNAUTHENTICATED`  | Falta el token, es inválido/expirado o la cuenta está inactiva |
| 500    | `INTERNAL_ERROR`   | Falla inesperada; mensaje genérico                 |

## Reglas de validación

Esquema `signInSchema` (Zod) y validación espejo en el cliente (CA02):

| Campo      | Tipo / reglas                                                             |
| ---------- | ------------------------------------------------------------------------- |
| `email`    | obligatorio, trim, email válido, 1–255, normalizado a minúsculas          |
| `password` | obligatorio, 1–128 (no se impone mínimo en login para no filtrar política) |

El cliente bloquea el submit y no llama a la API si hay campos obligatorios
vacíos (CA02). El servidor responde `400 VALIDATION_ERROR` si el body no cumple.

## Autorización — server

- `requireAuth`: verifica el Bearer, resuelve el usuario activo y deja
  `res.locals.auth = { usuarioId }`. `401 UNAUTHENTICATED` si falla.
- `requireRole(...nombres)`: exige que el usuario tenga al menos uno de los roles
  indicados entre sus asignaciones activas. `403 FORBIDDEN` si no.
- `requireHospitalAccess`: toma el `hospital-id` de `req.params.hospitalId`
  (configurable al construir el middleware), valida que el usuario tenga una
  asignación activa para ese hospital y expone el contexto en `res.locals`.
  `403 FORBIDDEN` si no. Queda como primitiva reutilizable para 004.
- En 003 el único endpoint protegido es `GET /auth/me` (usa `requireAuth`). La
  verificación hospitalaria se entrega como middleware y se cubre con tests
  unitarios; no se expone todavía un endpoint hospitalario concreto (Decisión
  D6). El frontend, además, valida el `:hospitalId` contra `me.hospitales`.

## Flujo — client

### Árbol de rutas

```
/                    público
/auth/sign-in        público · RequireGuest
/auth/sign-up        público · RequireGuest
/portal              RequireAuth · RequireArea(portal)      → PACIENTE
/portal/select       RequireAuth · RequireArea(staff)        → selector multi-hospital
/portal/:hospitalId  RequireAuth · RequireArea(staff) · HospitalGuard
/dashboard           RequireAuth · RequireArea(dashboard)    → SUPER_ADMIN
/sin-acceso          RequireAuth                             → autenticado sin área
*                    NotFound
```

`/portal/select` es un segmento estático y React Router lo prioriza por sobre
`/portal/:hospitalId`.

### Contexto de sesión

- `context/AuthContext.tsx` expone `{ status, me, signIn, signOut }` con
  `status ∈ 'loading' | 'authenticated' | 'unauthenticated'`.
- Al montar, si hay token en `localStorage`, consulta `GET /auth/me` (`useMe`).
  Mientras resuelve, `status = 'loading'` (los guards muestran un spinner). Si
  `me` responde `401`, limpia el token y queda `unauthenticated`.
- `lib/auth-token.ts`: `getToken` / `setToken` / `clearToken` sobre
  `localStorage`.
- `lib/http.ts`: inyecta `Authorization` si hay token. Ante una respuesta `401`
  `UNAUTHENTICATED` se limita a lanzar `ApiError` (el `lib` no conoce la
  navegación ni el contexto de sesión).
- `AuthContext.tsx` configura un `QueryCache`/`MutationCache` con `onError`: si el
  error es `ApiError` con `code = 'UNAUTHENTICATED'`, ejecuta `signOut()` (limpia
  token + cache) y los guards reaccionan al cambio de `status`. Así el manejo del
  `401` vive en la capa de contexto, respetando el layering `lib` ← `services` ←
  `hooks`/`context`.

### Resolución del destino (`lib/landing.ts`)

`resolveLanding(me)` puro, con la jerarquía fija de privilegio aprobada:

1. Si tiene `SUPER_ADMIN` global → `/dashboard`.
2. Si tiene ≥1 hospital accesible → 1 hospital ⇒ `/portal/{id}`;
   ≥2 ⇒ `/portal/select`.
3. Si tiene `PACIENTE` global → `/portal`.
4. En otro caso → `/sin-acceso`.

La jerarquía (`SUPER_ADMIN > HOSPITAL_ADMIN > MEDICO > staff > PACIENTE`) solo
discrimina entre estas áreas: los roles de staff (`HOSPITAL_ADMIN`, `MEDICO`,
`ENFERMERO`, `RECEPCIONISTA`, `AUDITOR`) comparten el portal hospitalario.

### Guards

- `RequireAuth`: si `status = 'loading'` muestra spinner; si es
  `unauthenticated` redirige a `/auth/sign-in` (CA11).
- `RequireGuest`: si está autenticado redirige a `resolveLanding(me)`.
- `RequireArea(area)`: valida que el `me` corresponda al área (`portal`,
  `staff`, `dashboard`); si no, redirige a `resolveLanding(me)`.
- `HospitalGuard`: valida que `:hospitalId` esté en `me.hospitales`; si no,
  redirige a `resolveLanding(me)` (CA09). Un `PACIENTE` que entra a
  `/portal/{id}` es rechazado.

### Página de inicio de sesión

- `pages/auth/SignIn.tsx` reemplaza el placeholder. Contiene
  `components/auth/SignInForm.tsx` (correo + contraseña con toggle de
  visibilidad, reutilizando `PasswordField`) y un enlace a `/auth/sign-up`.
- Se agrega un acceso a `/auth/sign-in` desde `pages/Home.tsx` (además del
  existente desde la pantalla de éxito de `/auth/sign-up`), cumpliendo CA01.
- Validación local de campos obligatorios antes de llamar a la API (CA02).
- En éxito: guarda el token, invalida/refresca `useMe`, resuelve el landing y
  navega (CA08). En error `401` muestra un mensaje genérico
  ("El correo o la contraseña no son correctos.") sin distinguir el motivo
  (CA12).

### Cierre de sesión

- `signOut()` limpia el token y el cache de TanStack Query y navega a
  `/auth/sign-in` (CA13). Un componente de encabezado/layout con el botón
  "Cerrar sesión" se incluye en los placeholders de área.

### Placeholders

`pages/portal/{PatientPortal,HospitalPortal,HospitalSelect}.tsx`,
`pages/dashboard/Dashboard.tsx` y `pages/SinAcceso.tsx` son mínimos: muestran el
contexto de sesión (nombre, rol, hospital) y el botón de cerrar sesión.

## Testing

- `server` (Vitest + supertest):
  - Service `signIn`: éxito (token emitido), contraseña incorrecta, email
    inexistente (verificación dummy), cuenta inactiva → todos `401`
    `INVALID_CREDENTIALS`.
  - `lib/jwt.ts`: firma/verificación, token expirado y firma inválida.
  - `requireAuth`: sin header, token inválido, usuario inexistente y usuario
    inactivo → `401 UNAUTHENTICATED`; token válido con usuario activo → pasa.
  - `requireRole` / `requireHospitalAccess`: `403` cuando no corresponde.
  - `GET /auth/me`: shape completo con repos fake (persona, roles, permisos,
    hospitales); `401` sin token.
  - Resolución de permisos: unión de permisos de roles y directos, únicos y
    activos.
  - Se actualiza el test de `error-handler` por el mensaje `500` neutral.
  - Datos de prueba con `@faker-js/faker`.
- `client`: `npm run lint`, `npm run typecheck` y stories de Storybook para el
  formulario de inicio de sesión (estado inicial, error genérico, cargando). No
  se agrega runner de tests al client en esta historia.

## Dependencias nuevas

- `server`: `jose` (firma/verificación de JWT).
- `server` env: `JWT_SECRET` (obligatoria) y `JWT_EXPIRES_IN` (default `8h`),
  agregadas a `env.ts` y `.env.example`.
- `client`: ninguna.
- Sin migraciones de base de datos.

## Decisiones y trade-offs

### D1 — Rutas según CA08

Se respeta el texto literal: `/portal` es el área de `PACIENTE` y
`/portal/{hospital-id}` el portal de staff. Comparten prefijo pero los guards
distinguen ruta exacta (`/portal`) de ruta con parámetro (`/portal/:hospitalId`).

### D2 — Estado de cuenta unificado en `fecha_baja`

CA04 nombra "dada de baja" y "deshabilitada"; el modelo solo tiene
`usuario.fecha_baja`. Se unifican: `fecha_baja` no nula ⇒ cuenta inactiva y no
puede iniciar sesión. Evita una migración en 003; si se necesita distinguir los
estados, será una historia posterior.

### D3 — JWT stateless en `localStorage`, sin refresh

Elegido por la proyección a `native` (mismo `Authorization: Bearer`). El logout
**finaliza** la sesión en el cliente, pero no invalida el token en el servidor.
Para sostener CA04 se revalida la cuenta en cada request. Riesgo conocido: un
token en `localStorage` es accesible a JavaScript (XSS); se acepta para 003 y se
mitiga con revalidación por request y TTL de 8 horas.

### D4 — Error de login uniforme

Todo fallo de login devuelve `401 INVALID_CREDENTIALS` genérico, incluso para
cuentas inactivas, satisfaciendo CA12 (no revelar existencia del correo ni estado
de cuenta).

### D5 — El frontend resuelve el destino

`POST /auth/sign-in` devuelve solo el token; el frontend consulta `/auth/me`
(fuente única del estado de sesión) y calcula el landing con `resolveLanding`.
La API no queda acoplada a las URLs del cliente.

### D6 — CA09 vía middleware + `me.hospitales`

En 003 no hay funcionalidades de portal, así que la autorización hospitalaria se
entrega como middleware reutilizable (probado con tests) más la lista de
hospitales en `/auth/me` y el `HospitalGuard` en el cliente. Un endpoint
hospitalario concreto llega en 004.

## Trazabilidad CA ↔ artefactos

| CA   | Artefacto                                                                 |
| ---- | ------------------------------------------------------------------------- |
| CA01 | Ruta `/auth/sign-in` + accesos desde `/auth/sign-up` y `Home`             |
| CA02 | `SignInForm` + `signInSchema`; bloqueo de submit sin campos obligatorios  |
| CA03 | `authService.signIn` + `usuario.buscarPorEmailConCredenciales` + argon2   |
| CA04 | Chequeo `fecha_baja IS NULL` en `signIn` y en `requireAuth`               |
| CA05 | `lib/jwt.ts` (HS256, 8h) + token en `localStorage` + `apiFetch`           |
| CA06 | `GET /auth/me` con repos de usuario/persona/rol/permiso/hospital          |
| CA07 | `GET /auth/me` sin re-credenciales + `useMe`                              |
| CA08 | `resolveLanding` + árbol de rutas (`/portal`, `/portal/:id`, `/dashboard`) |
| CA09 | `hospitales` en `/auth/me` + `HospitalGuard` + `requireHospitalAccess`    |
| CA10 | `requireRole`/permisos en backend; `me` gobierna la UI                    |
| CA11 | `requireAuth` en server + `RequireAuth` en client (`401 UNAUTHENTICATED`) |
| CA12 | `401 INVALID_CREDENTIALS` genérico + verificación dummy de hash           |
| CA13 | `signOut` (token + cache) + guards que exigen re-autenticación            |
