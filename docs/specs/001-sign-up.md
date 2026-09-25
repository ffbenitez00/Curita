# 001 — Registro de usuario (sign-up)

## Contexto

Curita es un monorepo con frontend web (`client`), API HTTP (`server`) y app
Android (`native`) que comparten contrato de API e identidad visual. Esta spec
cubre la historia **001 - sign-up**: el alta de una cuenta de usuario mediante un
proceso de onboarding.

El modelo de datos ya dispone de las entidades `persona` y `usuario`. La entidad
`usuario` mantiene una relación uno a uno con `persona` (`usuario.id_persona`
único) y no almacena el correo electrónico; el correo vive en `persona.email`.
Esta spec **no modifica el esquema**: los campos obligatorios se validan en el
flujo de registro, manteniendo las columnas `persona.fecha_nacimiento`,
`persona.telefono`, `persona.email` y `persona.domicilio` como nullable en la
base de datos.

## Objetivo

Permitir que una persona sin cuenta se registre mediante un onboarding de varios
pasos, ingresando sus datos personales y credenciales, para crear de forma
**atómica** una `Persona` y su `Usuario` asociado.

## Historia de usuario

> **Como** persona que aún no posee una cuenta,
> **quiero** registrarme mediante un proceso de onboarding ingresando mis datos
> personales y credenciales,
> **para** crear mi cuenta de usuario y posteriormente poder acceder a las
> funcionalidades del sistema correspondientes a mi cuenta.

## Alcance

**Incluido**

- API `POST /auth/sign-up` en `server` con arquitectura layered.
- Wizard de registro accesible en `/auth/sign-up` en `client`.
- Página placeholder `/auth/sign-in` para continuar el flujo de autenticación.
- Validaciones de datos obligatorios, formato y duplicados.
- Creación atómica de `Persona` + `Usuario`.
- Hashing de contraseña con argon2id.

**Fuera de alcance (non-goals)**

- Inicio de sesión, emisión/validación de JWT y manejo de sesión (historia 002).
- Recuperación de contraseña, verificación de correo, asignación de roles o
  permisos, y alta de `paciente`.
- Implementación en `native`.
- Cambios de esquema o migraciones de base de datos.

## Criterios de aceptación

### CA01 — Acceso al registro

- El sistema debe proporcionar una opción para registrarse.
- La opción debe dirigir al usuario a `/auth/sign-up`.

### CA02 — Datos personales

- El sistema debe permitir ingresar nombre, apellido, número de documento,
  fecha de nacimiento, sexo, teléfono y domicilio.
- El sistema debe indicar cuáles de estos datos son obligatorios (todos).
- El sistema debe validar el formato y las restricciones correspondientes a cada
  dato.

### CA03 — Datos de acceso

- El sistema debe permitir ingresar un correo electrónico.
- El sistema debe permitir ingresar una contraseña y su confirmación.
- El sistema debe validar que ambas contraseñas coincidan.
- El sistema no debe almacenar la contraseña en texto plano.

### CA04 — Validación de persona existente

- El sistema debe impedir el registro cuando el número de documento ya se
  encuentre asociado a una `Persona` existente.
- El sistema debe informar al usuario que los datos proporcionados ya se
  encuentran registrados.
- El sistema debe verificar la disponibilidad del número de documento al
  completar el paso de datos personales, antes de habilitar el paso siguiente.

### CA05 — Validación de cuenta existente

- El sistema debe impedir el registro cuando el correo electrónico ya se
  encuentre asociado a una cuenta existente.
- El sistema debe informar al usuario que el correo electrónico ya se encuentra
  registrado.

### CA06 — Onboarding

- El registro debe realizarse mediante un flujo compuesto por pasos.
- El usuario debe poder avanzar entre los pasos cuando los datos del paso actual
  sean válidos.
- El sistema no debe permitir avanzar cuando existan errores de validación en el
  paso actual.
- El avance de cada paso incluye la verificación de unicidad que corresponda:
  disponibilidad del número de documento al salir del paso 1 y disponibilidad
  del correo al salir del paso 2. El paso 3 (confirmación) llega ya validado.

### CA07 — Confirmación

- Antes de completar el registro, el sistema debe mostrar un resumen de los datos
  ingresados.
- El usuario debe poder confirmar el registro.

### CA08 — Creación de entidades

- Al confirmar un registro válido, el sistema debe crear una entidad `Persona`.
- El sistema debe crear una entidad `Usuario`.
- El `Usuario` debe quedar asociado exclusivamente a la `Persona` creada.
- La operación debe realizarse de forma atómica.

### CA09 — Registro exitoso

- Una vez creadas correctamente ambas entidades, el sistema debe informar que el
  registro fue realizado correctamente.
- El sistema debe permitir continuar hacia el flujo de inicio de sesión.

### CA10 — Errores

- Ante un error durante el proceso, el sistema debe informar el problema sin
  exponer información sensible.
- Si la creación de `Persona` y `Usuario` falla, no debe quedar un registro
  parcialmente creado.

## Arquitectura — server

Layering objetivo (`routes → controllers → services → repositories → db`), un
módulo por dominio. No se importa Express en `services`/`repositories`.

```
server/src/
  app.ts                              # monta middleware + router de /auth
  db.ts                               # exporta db, pool y withTransaction(fn)
  lib/
    password.ts                       # hash / verify con argon2id
    http-error.ts                     # AppError (status + code + details)
  middleware/
    validate.ts                       # validación de request con Zod
    error-handler.ts                  # mapea AppError/Zod/pg → JSON uniforme
  modules/
    auth/
      auth.routes.ts                  # POST /auth/sign-up y POST /auth/availability
      auth.controller.ts              # parsea request, llama service, da forma a la respuesta
      auth.service.ts                 # reglas de negocio + orquestación transaccional
      auth.schemas.ts                 # esquemas Zod de request/response
    persona/persona.repository.ts     # acceso a datos de persona
    usuario/usuario.repository.ts     # acceso a datos de usuario
```

**Atomicidad (CA08, CA10).** `db.ts` expone `withTransaction(fn)` que envuelve
`db.transaction`. El service ejecuta la creación de `persona` y `usuario` dentro
de una única transacción; si cualquiera falla, no queda registro parcial. Los
repositorios reciben el executor (`tx`) como parámetro, de modo que el service
compone ambos dentro de la misma transacción.

**Inyección de dependencias.** El service se construye con
`{ transaction, hasher, personaRepository }`; en producción recibe las
implementaciones reales y en tests recibe dobles (repos fake, transaction runner
fake, hasher fake). El controller usa la instancia de producción. El
`personaRepository` de lectura se usa para las consultas de disponibilidad.

**Manejo de errores (CA10).** `error-handler` centraliza la traducción a
respuestas HTTP, sin exponer stack traces, mensajes de base de datos ni detalles
de hashing. Los errores de duplicado se detectan con un pre-chequeo para dar un
mensaje amigable y, como respaldo ante concurrencia, capturando la violación de
unicidad de PostgreSQL (`código 23505`) dentro de la transacción.

## Contrato de API

### `POST /auth/sign-up`

Request `application/json`:

```json
{
  "nombre": "Ana",
  "apellido": "Pérez",
  "numeroDocumento": "30123456",
  "fechaNacimiento": "1990-05-14",
  "sexo": "Femenino",
  "telefono": "+54 11 5555 1234",
  "domicilio": "Av. Siempre Viva 742",
  "email": "ana@example.com",
  "password": "secreto123",
  "passwordConfirmation": "secreto123"
}
```

Respuesta `201 Created` (datos públicos; nunca `password` ni `password_hash`):

```json
{
  "id": "3f1c…",
  "personaId": "9a2b…",
  "nombre": "Ana",
  "apellido": "Pérez",
  "numeroDocumento": 30123456,
  "email": "ana@example.com"
}
```

Errores (envelope uniforme `{ "error": { "code", "message", "details?" } }`):

| Status | `code`                        | Cuándo                                            |
| ------ | ----------------------------- | ------------------------------------------------- |
| 400    | `VALIDATION_ERROR`            | Datos ausentes o inválidos (`details` por campo)  |
| 409    | `DOCUMENT_ALREADY_REGISTERED` | `numeroDocumento` ya asociado a una `Persona`     |
| 409    | `EMAIL_ALREADY_REGISTERED`    | `email` ya asociado a una cuenta                  |
| 500    | `INTERNAL_ERROR`              | Falla inesperada; mensaje genérico, sin detalles  |

Ejemplo `400`:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Hay datos inválidos en el formulario.",
    "details": [{ "field": "email", "message": "Ingresá un correo válido." }]
  }
}
```

Los mensajes de error y de UI están en español. El servicio lanza errores de
dominio (`AppError`) que el `error-handler` mapea a HTTP; los errores de
validación de Zod se mapean a `400` con `details`.

### `POST /auth/availability`

Verifica la disponibilidad de un número de documento y/o un correo antes de
confirmar el registro. Se invoca al salir de cada paso del onboarding. Es una
operación de solo lectura y su resultado es **advisory**: la unicidad
autoritativa la garantizan los constraints al confirmar el registro.

Request `application/json` (al menos un campo):

```json
{ "numeroDocumento": "30123456" }
```

o

```json
{ "email": "ana@example.com" }
```

Respuesta `200 OK` (solo los campos consultados):

```json
{ "numeroDocumentoDisponible": true }
```

```json
{ "emailDisponible": false }
```

| Status | `code`             | Cuándo                                            |
| ------ | ------------------ | ------------------------------------------------- |
| 400    | `VALIDATION_ERROR` | No se envió ningún dato o el formato es inválido  |

## Reglas de validación

Todos los campos son obligatorios (CA02, CA03). Reglas por campo:

| Campo                   | Tipo / reglas                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------ |
| `nombre`                | string, trim, 1–100, letras (incluidas acentuadas) y espacios                                           |
| `apellido`              | string, trim, 1–100, letras (incluidas acentuadas) y espacios                                           |
| `numeroDocumento`       | string de dígitos; el cliente exige exactamente 8 dígitos; positivo y dentro del rango de `bigint`; se persiste como número |
| `fechaNacimiento`       | fecha ISO `YYYY-MM-DD`, válida y no futura                                                              |
| `sexo`                  | uno de `Masculino`, `Femenino`, `Otro`                                                                  |
| `telefono`              | string, trim, 1–20, dígitos, espacios y `+ - ( )`                                                       |
| `domicilio`             | string, trim, 1–255                                                                                     |
| `email`                 | email válido, 1–255, normalizado a minúsculas y sin espacios; debe ser único (case-insensitive)         |
| `password`              | 8–128 caracteres                                                                                        |
| `passwordConfirmation`  | igual a `password`                                                                                      |

## Flujo — client

- Se agrega la ruta `/auth/sign-up` en `client/src/routes/AppRoutes.tsx`.
- `client/src/pages/auth/SignUp.tsx`: wizard de tres pasos con estado local:
  1. **Datos personales** — nombre, apellido, número de documento, fecha de
     nacimiento, sexo, teléfono, domicilio.
  2. **Datos de acceso** — correo, contraseña y confirmación.
  3. **Confirmación** — resumen de los datos ingresados y acción de confirmar.
- Cada paso valida el formato de sus campos y bloquea el avance si hay errores
  (CA02, CA03, CA06). Se indica qué campos son obligatorios (CA02).
- Al salir del paso 1 se verifica la disponibilidad del documento y al salir del
  paso 2 la del correo, vía `checkAvailability()` (`POST /auth/availability`); si
  el dato ya está registrado se muestra el error en el campo y no se avanza
  (CA04, CA05). Si la verificación falla por red/servidor, se muestra un error
  genérico y no se avanza.
- El paso 3 (confirmación) llega con los datos ya validados; el envío final usa
  `useMutation` sobre `signUp()` y, en caso de éxito, muestra el mensaje de
  registro correcto con acceso a `/auth/sign-in` (CA09).
- Como respaldo ante una carrera, los `409` del submit se mapean al paso/campo
  correspondiente y el `400` a sus campos; el `500` muestra un mensaje genérico
  (CA10).
- `client/src/services/auth.service.ts` implementa `signUp()` y
  `checkAvailability()` sobre la primitiva `client/src/lib/http.ts` (`apiFetch`),
  y `client/src/hooks/{useSignUp,useCheckAvailability}.ts` exponen las
  mutaciones; reutilizan el prefijo `/api` y el proxy de Vite.
- `client/src/pages/auth/SignIn.tsx`: página placeholder mínima para que la ruta
  `/auth/sign-in` exista; el login real se implementa en 002.
- Se agregan stories de Storybook para los pasos del wizard.

## Testing

- `server`: Vitest + supertest.
  - Unit tests del service con repositorios fake, `transactionRunner` fake y
    hasher fake.
  - Tests de validación de los esquemas Zod.
  - Tests de ruta con supertest, inyectando repos fake (sin Postgres).
  - Datos de prueba generados con `@faker-js/faker`.
- `client`: `npm run lint`, `npm run typecheck` y stories de Storybook.

## Dependencias nuevas

- `server`: `zod`, `argon2`; dev: `@faker-js/faker`.
- No se agrega librería JWT en esta historia (el registro no emite token).

## Trazabilidad CA ↔ artefactos

| CA   | Artefacto                                                              |
| ---- | ---------------------------------------------------------------------- |
| CA01 | Ruta `/auth/sign-up` + acceso desde la UI                              |
| CA02 | Wizard paso 1 + esquema Zod de datos personales                        |
| CA03 | Wizard paso 2 + hashing argon2id                                       |
| CA04 | `POST /auth/availability` (documento) + pre-chequeo + `23505` → `409`  |
| CA05 | `POST /auth/availability` (email) + pre-chequeo + `23505` → `409`      |
| CA06 | Validación por paso (formato + disponibilidad) que bloquea el avance   |
| CA07 | Paso 3: resumen + confirmación                                         |
| CA08 | `withTransaction`: `persona` + `usuario` en una transacción            |
| CA09 | `201` + pantalla de éxito + acceso a `/auth/sign-in`                   |
| CA10 | `error-handler` centralizado + rollback transaccional sin datos sensibles |
