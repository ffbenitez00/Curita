# 005 — Inicio de sesión en la app nativa (sign-in native, solo pacientes)

## Contexto

Curita es un monorepo con frontend web (`client`), API HTTP (`server`) y app
nativa (`native`) que comparten contrato de API e identidad visual. La historia
003 implementó el ciclo de autenticación (`POST /auth/sign-in`, `GET /auth/me`,
JWT, `AuthContext`, guards y resolución de landing por rol) en `server` y
`client`, dejando la implementación en `native` explícitamente fuera de alcance.
La historia 004 implementó el registro (`POST /auth/sign-up` y
`POST /auth/availability`) en `native` y dejó `/auth/sign-in` como **placeholder
sin login real**.

Esta spec cubre el **inicio de sesión en `native`**, reutilizando el contrato ya
existente. **No modifica el `server`** ni el esquema de base de datos.

A diferencia del `client` (multi-rol), la app nativa está pensada **únicamente
para pacientes**: el único área protegida es `/portal`. No se implementan
`/dashboard`, `/portal/{hospitalId}`, `/portal/select` ni el portal hospitalario.

## Objetivo

Permitir que un paciente registrado inicie sesión en la app nativa con su correo
y contraseña, obtenga un token de acceso (JWT) que identifique su sesión,
consulte su contexto (usuario, persona, roles, permisos y hospitales) mediante
`GET /auth/me` y acceda a `/portal`, rechazando a las cuentas que no posean el
rol `PACIENTE`.

## Historia de usuario

> **Como** paciente registrado,
> **quiero** iniciar sesión en la app nativa utilizando mis credenciales,
> **para** acceder de forma segura a mi portal del paciente.

## Alcance

**Incluido**

- Pantalla de inicio de sesión real en `/auth/sign-in` de `native`, con correo y
  contraseña, reutilizando `LabeledInput` y `PasswordField`.
- Almacenamiento del token de acceso **en memoria** durante la vida del proceso.
- `AuthContext` con `{ status, session, signIn, signOut }` y `useMe`.
- Inyección de `Authorization: Bearer <token>` en la primitiva HTTP `apiFetch`.
- Guardas de ruta en Expo Router: invitado (`auth`) y paciente (`/portal`).
- Pantalla placeholder del portal del paciente en `/portal` con cierre de sesión.
- Pantalla dedicada `/sin-acceso` para cuentas autenticadas que no sean pacientes.
- Manejo global de `401 UNAUTHENTICATED` → cierre de sesión.
- Acceso a `/auth/sign-in` desde la pantalla de inicio y desde el éxito del
  registro (ya existente).

**Fuera de alcance (non-goals)**

- Persistencia del token entre ejecuciones (cada inicio en frío exige volver a
  iniciar sesión). Ver Decisión D2.
- Áreas de staff: `/dashboard`, `/portal/{hospitalId}`, `/portal/select` y
  resolución multi-hospital. La app es solo para pacientes.
- Refresh tokens, rotación de tokens, invalidación server-side y endpoint de
  sign-out (el cierre de sesión es solo en el cliente).
- Funcionalidades reales dentro de `/portal` (es placeholder).
- Recuperación de contraseña, verificación de correo y alta de usuarios.
- Cambios en `server`, esquema o migraciones.
- Tests automatizados en `native` (se verifica con `lint` + `typecheck` y prueba
  manual en Expo Go).

## Criterios de aceptación

### CA01 — Acceso al inicio de sesión

- La pantalla de inicio debe ofrecer una opción para iniciar sesión.
- La opción debe dirigir al usuario a `/auth/sign-in`.
- `/auth/sign-in` debe ser accesible para usuarios no autenticados.
- Un paciente con sesión vigente que acceda a `/auth/sign-in` o `/auth/sign-up`
  debe ser redirigido a `/portal`.

### CA02 — Ingreso de credenciales

- Se debe poder ingresar un correo electrónico.
- Se debe poder ingresar una contraseña.
- Se deben validar los campos obligatorios antes de autenticar.
- No se debe llamar a la API cuando existan campos obligatorios incompletos.

### CA03 — Validación de credenciales

- El sistema debe verificar que exista un Usuario asociado al correo ingresado.
- El sistema debe verificar que la contraseña ingresada sea válida.
- El sistema debe rechazar el acceso cuando las credenciales no sean válidas.
- El sistema no debe revelar si el correo existe cuando las credenciales sean
  incorrectas (mensaje genérico).

### CA04 — Estado de la cuenta

- El sistema debe verificar que la cuenta del Usuario se encuentre habilitada.
- Una cuenta dada de baja o deshabilitada (`usuario.fecha_baja` no nula) debe
  impedir el inicio de sesión.
- El rechazo de una cuenta inactiva debe ser indistinguible del de credenciales
  incorrectas (mismo `401 INVALID_CREDENTIALS`).

### CA05 — Autenticación exitosa

- Con credenciales válidas y cuenta habilitada, el sistema debe autenticar al
  usuario y emitir un token de acceso (JWT).
- El token debe identificar al usuario en las solicitudes posteriores mediante
  `Authorization: Bearer <token>`.
- El token debe tener una vigencia de 8 horas.
- La sesión debe mantenerse vigente hasta la expiración del token o el cierre de
  sesión.

### CA06 — Identificación del usuario autenticado

- El sistema debe permitir obtener el Usuario y la Persona asociada a la sesión.
- El sistema debe identificar los roles, permisos y hospitales del usuario
  autenticado mediante `GET /auth/me`.

### CA07 — Consulta del usuario autenticado

- Debe existir una operación para consultar la información del usuario
  autenticado a partir de la sesión vigente (`GET /auth/me`).
- La operación debe devolver, como mínimo, el Usuario, la Persona, los roles y
  los permisos.
- La operación no debe requerir que el usuario vuelva a proporcionar sus
  credenciales.

### CA08 — Redirección según rol (solo pacientes)

- Luego de una autenticación exitosa, si el usuario posee el rol global
  `PACIENTE` (`idHospital` nulo), el sistema debe dirigirlo a `/portal`.
- Si el usuario autenticado no posee el rol global `PACIENTE`, el sistema no debe
  establecer sesión: descarta el token, no persiste estado y muestra la pantalla
  `/sin-acceso`.
- El destino se resuelve en el cliente a partir de `GET /auth/me` (ver Decisión
  D5). La API no queda acoplada a rutas del cliente.

### CA09 — Protección de `/portal`

- `/portal` debe requerir una sesión de paciente autenticado.
- Un usuario no autenticado que intente acceder a `/portal` debe ser redirigido a
  `/auth/sign-in`.
- Un usuario autenticado sin rol `PACIENTE` que intente acceder a `/portal` debe
  ser redirigido a `/sin-acceso`.
- La protección no debe depender únicamente de las validaciones del cliente: el
  backend rechaza con `401 UNAUTHENTICATED` las solicitudes sin sesión válida.

### CA10 — Cierre de sesión

- El usuario autenticado debe disponer de una opción para cerrar sesión en
  `/portal`.
- Al cerrar sesión, el sistema debe eliminar el token y el estado de sesión, y
  limpiar el cache de TanStack Query.
- Luego de cerrar sesión, el usuario no debe poder acceder a `/portal` sin una
  nueva autenticación.

### CA11 — Manejo de errores

- Si las credenciales son inválidas, se debe mostrar un mensaje genérico
  ("El correo o la contraseña no son correctos.") sin distinguir el motivo.
- Un error de red o `500 INTERNAL_ERROR` debe mostrar un mensaje genérico.
- Una respuesta `401 UNAUTHENTICATED` en cualquier query o mutación debe cerrar la
  sesión y redirigir a `/auth/sign-in`.
- No se debe exponer información sensible durante la autenticación.

### CA12 — Expiración de la sesión

- Cuando el token expire o deje de ser válido, la siguiente operación protegida
  fallará con `401 UNAUTHENTICATED`.
- Ante esa situación, el sistema debe cerrar la sesión y requerir un nuevo inicio
  de sesión.

## Flujo — native

### Árbol de rutas (Expo Router)

```
app/_layout.tsx             providers existentes + AuthProvider · <Stack>
app/index.tsx               público · inicio (sin cambios)
app/auth/_layout.tsx        público · guarda de invitado
app/auth/sign-in.tsx        formulario real de inicio de sesión
app/auth/sign-up.tsx        existente (sin cambios)
app/sin-acceso.tsx          público · aviso para no pacientes
app/(patient)/_layout.tsx   guarda de paciente
app/(patient)/portal.tsx    /portal · placeholder + cerrar sesión
```

`(patient)` es un grupo de Expo Router: no agrega segmento a la URL, por lo que
`app/(patient)/portal.tsx` responde en `/portal`.

### Guardas

- `app/auth/_layout.tsx` (invitado): si `status = 'authenticated'` y el usuario
  es paciente, redirige a `/portal`; en otro caso renderiza.
- `app/(patient)/_layout.tsx` (paciente): si `status = 'unauthenticated'`
  redirige a `/auth/sign-in`; si está autenticado y no es paciente redirige a
  `/sin-acceso`; en otro caso renderiza sus pantallas.

Ambas guardas usan `<Redirect />` de Expo Router y se apoyan en `useAuth()`.

### Contexto de sesión

- `context/AuthContext.tsx` expone `{ status, session, signIn, signOut }` con
  `status ∈ 'loading' | 'authenticated' | 'unauthenticated'`.
- `signIn(input)`: `POST /auth/sign-in` → `setToken(accessToken)` →
  `queryClient.fetchQuery(['auth', 'me'])` → devuelve `session`.
- `signOut()`: `clearToken()`, `setHasToken(false)` y
  `queryClient.removeQueries({ queryKey: ['auth', 'me'] })`. No hay endpoint de
  sign-out en el servidor (Decisión D3 de 003).
- Al montar, si no hay token (siempre, por almacenamiento en memoria) el estado
  es `unauthenticated`; no requiere bootstrap asíncrono. El estado `loading` se
  conserva por paridad con el `client` y para una futura persistencia.
- Se suscribe a `QueryCache` y `MutationCache`: todo error `ApiError` con
  `code = 'UNAUTHENTICATED'` ejecuta `signOut()`, y las guardas reaccionan al
  cambio de `status` (CA11/CA12), respetando el layering
  `lib ← services ← hooks/context`.

### Token en memoria (`lib/auth-token.ts`)

`getToken` / `setToken` / `clearToken` sobre una variable de módulo. Al ser
síncrono, `apiFetch` inyecta `Authorization: Bearer <token>` igual que el
`client`, sin operaciones asíncronas.

### Página de inicio de sesión

- `app/auth/sign-in.tsx` reemplaza el placeholder. Contiene
  `components/auth/SignInForm.tsx` (correo + contraseña con ver/ocultar) y un
  enlace a `/auth/sign-up`.
- Validación local de campos obligatorios antes de llamar a la API (CA02).
- En éxito: `signIn(values)`; si `esPaciente(session)` → `router.replace('/portal')`
  (CA08); si no → `await signOut()` (descarta el token) y
  `router.replace('/sin-acceso')`.
- En error `401 INVALID_CREDENTIALS` muestra
  "El correo o la contraseña no son correctos." sin distinguir el motivo (CA11).

### Rechazo de no pacientes

La verificación de rol ocurre en el flujo de `sign-in` inmediatamente después de
resolver `GET /auth/me`: un usuario sin rol global `PACIENTE` nunca llega a
persistir el token. La guarda de `(patient)` revalida la condición como defensa
adicional ante navegación directa.

### Cierre de sesión y portal

`app/(patient)/portal.tsx` muestra el saludo al paciente (nombre) y el botón
"Cerrar sesión", que ejecuta `signOut()`; la guarda redirige a `/auth/sign-in`
(CA10).

## Arquitectura — native

Se espeja la arquitectura por capas del `client`:

```
native/src/
  app/
    _layout.tsx                    # providers + AuthProvider
    index.tsx                      # inicio (acceso a sign-in ya existente)
    auth/
      _layout.tsx                  # guarda de invitado
      sign-in.tsx                  # formulario real
      sign-up.tsx                  # existente
    sin-acceso.tsx                 # aviso para no pacientes
    (patient)/
      _layout.tsx                  # guarda de paciente
      portal.tsx                   # /portal placeholder + cerrar sesión
  components/auth/
    SignInForm.tsx                 # presentacional (LabeledInput + PasswordField)
  context/
    AuthContext.tsx                # estado de sesión, signIn/signOut, 401
  hooks/
    useMe.ts                       # useQuery ['auth','me']
  services/
    auth.service.ts                # + signIn, getMe
  lib/
    auth-token.ts                  # token en memoria
    http.ts                        # + Authorization
    landing.ts                     # esPaciente / resolveLanding
    validation/signIn.ts           # validación de credenciales
  types/
    auth.ts                        # + SignInRequest, SignInResponse, Session, ...
```

Reglas: los `components` no llaman `fetch`; `services` es el único acceso HTTP;
los `types` no contienen runtime. Estado y side effects viven en
`context`/`hooks` con TanStack Query.

### Diferencias respecto del `client`

- La base URL es absoluta (`EXPO_PUBLIC_API_URL`); no hay proxy `/api`.
- El almacenamiento del token es en memoria (no `localStorage`), por lo que la
  sesión no sobrevive el cierre de la app.
- El ruteo es file-based (Expo Router) con guardas que redirigen mediante
  `<Redirect />`, en lugar de React Router con `<Navigate />`.
- No existen las áreas de staff ni la resolución multi-hospital; solo `/portal`.
- No hay Storybook ni runner de tests; la verificación es `lint` + `typecheck` +
  prueba manual.

## Contrato de API (reutilizado)

Envelope de error uniforme (igual que 001/002/003):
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

| Status | `code`                | Cuándo                                                     |
| ------ | --------------------- | ---------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`    | Campos faltantes o inválidos (`details` por campo)         |
| 401    | `INVALID_CREDENTIALS` | Email inexistente, contraseña incorrecta o cuenta inactiva |
| 500    | `INTERNAL_ERROR`      | Falla inesperada; mensaje genérico sin detalles            |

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
  "hospitales": []
}
```

Errores:

| Status | `code`            | Cuándo                                                        |
| ------ | ----------------- | ------------------------------------------------------------- |
| 401    | `UNAUTHENTICATED` | Falta el token, es inválido/expirado o la cuenta está inactiva |
| 500    | `INTERNAL_ERROR`  | Falla inesperada; mensaje genérico                            |

## Modelo de sesión (token en memoria)

- **Algoritmo:** HS256 (JWT emitido por el `server`).
- **Vigencia:** `expiresIn` (default `8h`, `28800` segundos).
- **Almacenamiento (native):** variable de módulo en `lib/auth-token.ts`. El
  token se pierde al terminar el proceso; iniciar la app de nuevo exige
  credenciales (Decisión D2).
- **Envío:** `apiFetch` agrega `Authorization: Bearer <token>` cuando hay token.
- **Revalidación por request:** el backend verifica firma y que el usuario siga
  activo; si no, responde `401 UNAUTHENTICATED`.
- **Cierre de sesión:** el cliente elimina el token y limpia el estado y el
  cache. No hay endpoint de sign-out ni invalidación server-side.

## Reglas de validación

Validación espejo en el cliente (CA02), previa a llamar a la API:

| Campo      | Tipo / reglas                                                              |
| ---------- | -------------------------------------------------------------------------- |
| `email`    | obligatorio, trim, email válido, 1–255                                     |
| `password` | obligatorio, 1–128 (no se impone mínimo en login para no filtrar política) |

El cliente bloquea el submit y no llama a la API si hay campos obligatorios
vacíos. El servidor responde `400 VALIDATION_ERROR` si el body no cumple.

Mensajes en español: "Ingresá tu correo electrónico.", "Ingresá un correo
válido.", "Ingresá tu contraseña.".

## Configuración de desarrollo

- `EXPO_PUBLIC_API_URL` debe apuntar al `server` accesible desde el dispositivo:
  - Emulador Android: `http://10.0.2.2:3000`.
  - Expo Go en iPhone/Android físico: `http://<IP-LAN-de-la-máquina>:3000`.
- En iOS, Expo Go permite HTTP a la IP local; evitar `--tunnel`.

## Testing

- `native`: `npm run lint`, `npm run typecheck`, `npm run format:check`.
- Prueba manual en Expo Go contra el `server` local:
  - Login de un paciente válido → redirección a `/portal`.
  - Contraseña incorrecta / correo inexistente → mensaje genérico.
  - Cuenta no paciente (staff/admin) → `/sin-acceso` (sin sesión).
  - Cierre de sesión desde `/portal` → vuelta a `/auth/sign-in`; `/portal` queda
    inaccesible.
  - Token inválido/expirado simulado → `401 UNAUTHENTICATED` → cierre de sesión.
  - Error de red → mensaje genérico.

## Dependencias nuevas

- Ninguna. El token en memoria no requiere `expo-secure-store` ni
  `@react-native-async-storage/async-storage`.
- Sin cambios en `server` ni migraciones de base de datos.

## Decisiones y trade-offs

### D1 — App nativa solo para pacientes

Se implementa únicamente `/portal` como área protegida. No se portan
`/dashboard`, `/portal/{hospitalId}` ni `/portal/select`. Un usuario no paciente
es rechazado explícitamente (CA08), evitando exponer áreas de staff en mobile.

### D2 — Sesión en memoria, sin persistencia

El token vive solo durante la vida del proceso. Trade-off aceptado: cada inicio
en frío exige autenticarse de nuevo, a cambio de simplicidad total (sin
dependencias de almacenamiento ni bootstrap asíncrono) y de no persistir un
secreto en el dispositivo. Es actualizable en una historia posterior a
`expo-secure-store` sin cambiar el resto del diseño.

### D3 — Rechazo de no pacientes en el flujo de `signIn`

La verificación de rol sucede tras `GET /auth/me`; si no hay rol global
`PACIENTE`, se descarta el token y no se establece sesión. La guarda de
`(patient)` actúa como defensa adicional. Evita dejar un token de staff vivo en
la app.

### D4 — Error de login uniforme

Todo fallo de login devuelve `401 INVALID_CREDENTIALS` genérico (reutilizado del
`server`), incluso para cuentas inactivas, cumpliendo CA03/CA04/CA11.

### D5 — El cliente resuelve el destino

`POST /auth/sign-in` devuelve solo el token; el cliente consulta `/auth/me`
(fuente única del estado de sesión) y decide con `esPaciente`/`resolveLanding`:
`/portal` si es paciente, `/sin-acceso` en caso contrario.

### D6 — Sin cambios en `server`, sin tests automatizados en `native`

La API ya cubre el contrato. La verificación nativa es `lint` + `typecheck` +
prueba manual, igual que en 004 (no hay runner de tests en `native`).

## Trazabilidad CA ↔ artefactos

| CA   | Artefacto                                                                 |
| ---- | ------------------------------------------------------------------------- |
| CA01 | `app/index.tsx` + ruta `/auth/sign-in` + guarda en `app/auth/_layout.tsx` |
| CA02 | `components/auth/SignInForm.tsx` + `lib/validation/signIn.ts`            |
| CA03 | `services/auth.service.ts` (`signIn`) + `401 INVALID_CREDENTIALS`         |
| CA04 | `signIn` del servidor (`fecha_baja IS NULL`) + mensaje genérico           |
| CA05 | `context/AuthContext.tsx` (`signIn`) + `lib/auth-token.ts` + `lib/http.ts` |
| CA06 | `services/auth.service.ts` (`getMe`) + `hooks/useMe.ts`                   |
| CA07 | `GET /auth/me` sin re-credenciales + `hooks/useMe.ts`                     |
| CA08 | `lib/landing.ts` (`esPaciente`) + flujo de `app/auth/sign-in.tsx`         |
| CA09 | `app/(patient)/_layout.tsx` + `requireAuth` del servidor                  |
| CA10 | `signOut` (token + sesión + cache) + botón en `app/(patient)/portal.tsx`  |
| CA11 | `ApiError` + mapeo de errores + suscripción a cache en `AuthContext`      |
| CA12 | `401 UNAUTHENTICATED` + `signOut` global en `AuthContext`                 |
