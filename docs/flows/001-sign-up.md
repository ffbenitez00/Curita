# Flujo 001 — Registro de usuario (sign-up)

**Spec:** [`docs/specs/001-sign-up.md`](../specs/001-sign-up.md)
**Modelo:** [`docs/models/persona`](../models/persona/persona.sql),
[`docs/models/usuario`](../models/usuario/usuario.sql)

## Actores y precondiciones

- **Persona:** visitante sin cuenta.
- **SPA (`client`):** wizard de onboarding en `/auth/sign-up`.
- **API (`server`):** endpoints `POST /auth/availability` y `POST /auth/sign-up`
  con arquitectura layered.
- **PostgreSQL:** persistencia de `persona` y `usuario`.

## 1. Onboarding en el cliente

Pasos del wizard con validación de formato y de unicidad dentro de cada paso
(CA02, CA03, CA04, CA05, CA06, CA07). El Paso 3 llega ya validado.

```mermaid
sequenceDiagram
  autonumber
  actor P as Persona
  participant SPA as SignUpPage SPA
  participant VAL as Validación cliente
  participant API as API /auth/availability

  P->>SPA: Abre /auth/sign-up
  P->>SPA: Completa Paso 1 · datos personales
  SPA->>VAL: validatePersonalData(values)

  alt Paso 1 con errores
    VAL-->>SPA: errores por campo
    SPA-->>P: Muestra errores y bloquea el avance
  else Paso 1 válido
    VAL-->>SPA: sin errores
    SPA->>API: POST /auth/availability { numeroDocumento }
    API-->>SPA: { numeroDocumentoDisponible }
    alt Documento ya registrado
      SPA-->>P: "Ya existe una persona con ese documento" y no avanza
    else Documento disponible
      SPA-->>P: Habilita el Paso 2
    end
  end

  P->>SPA: Completa Paso 2 · correo, contraseña y confirmación
  SPA->>VAL: validateAccessData(values)

  alt Paso 2 con errores
    VAL-->>SPA: errores por campo
    SPA-->>P: Muestra errores y bloquea el avance
  else Paso 2 válido
    VAL-->>SPA: sin errores
    SPA->>API: POST /auth/availability { email }
    API-->>SPA: { emailDisponible }
    alt Email ya registrado
      SPA-->>P: "Ese correo ya está registrado" y no avanza
    else Email disponible
      SPA-->>P: Paso 3 · resumen (sin contraseñas)
    end
  end

  P->>SPA: Confirma el registro
  SPA->>SPA: POST /auth/sign-up (ver diagrama 3)
  alt Registro 201
    SPA-->>P: Registro exitoso y acceso a /auth/sign-in
  else Error 400 o 409
    SPA-->>P: Mapea el error al paso y campo correspondiente
  else Error 500
    SPA-->>P: Error genérico sin datos sensibles
  end
```

## 2. Verificación de disponibilidad

Chequeo advisory que se ejecuta al salir de cada paso. La unicidad autoritativa
sigue garantizada por los constraints en el submit (CA04, CA05).

```mermaid
sequenceDiagram
  autonumber
  participant SPA as SignUpPage SPA
  participant API as API /auth/availability
  participant V as validateBody Zod
  participant SVC as AuthService
  participant DB as PostgreSQL

  alt Paso 1 · documento
    SPA->>API: POST /auth/availability { numeroDocumento }
  else Paso 2 · email
    SPA->>API: POST /auth/availability { email }
  end

  API->>V: availabilitySchema.safeParse(body)
  alt Body inválido (sin datos)
    V-->>API: AppError 400 VALIDATION_ERROR
    API-->>SPA: 400
  else Body válido
    V-->>API: res.locals.body saneado
    API->>SVC: checkDocumento / checkEmail
    SVC->>DB: SELECT persona WHERE numero_documento / lower(email)
    DB-->>SVC: fila existente o vacío
    SVC-->>API: { disponible: no existe }
    API-->>SPA: 200 { numeroDocumentoDisponible | emailDisponible }
  end
```

## 3. Registro end-to-end

Confirmación del registro y creación de entidades dentro de una única
transacción (CA08, CA10). El submit repite las validaciones como backstop de
carrera.

```mermaid
sequenceDiagram
  autonumber
  actor U as Persona
  participant SPA as SignUpPage SPA
  participant API as API /auth/sign-up
  participant V as validateBody Zod
  participant SVC as AuthService
  participant DB as PostgreSQL

  U->>SPA: Confirma el registro (Paso 3)
  SPA->>API: POST /auth/sign-up con los 10 campos
  API->>V: signUpSchema.safeParse(body)

  alt Datos inválidos
    V-->>API: AppError 400 VALIDATION_ERROR
    API-->>SPA: 400 con details por campo
    SPA-->>U: Muestra errores por campo
  else Datos válidos
    V-->>API: res.locals.body con datos saneados
    API->>SVC: signUp(input)
    Note over SVC: Hashea la contraseña con argon2id<br/>antes de abrir la transacción
    SVC->>DB: BEGIN
    SVC->>DB: SELECT persona WHERE numero_documento = ?
    SVC->>DB: SELECT persona WHERE lower(email) = ?

    alt Documento o email ya registrados (carrera)
      SVC-->>API: AppError 409 DOCUMENT/EMAIL_ALREADY_REGISTERED
      SVC->>DB: ROLLBACK
      Note over SVC,DB: No se creó ninguna entidad
      API-->>SPA: 409 con el motivo
      SPA-->>U: Informa que los datos ya están registrados
    else Documento y email libres
      SVC->>DB: INSERT persona con datos personales y email
      DB-->>SVC: persona.id
      SVC->>DB: INSERT usuario con id_persona y password_hash
      DB-->>SVC: usuario.id
      SVC->>DB: COMMIT
      Note over SVC,DB: Ambos INSERT confirman o ninguno (atómico)
      SVC-->>API: SignUpResult sin contraseña
      API-->>SPA: 201 id, personaId, nombre, apellido, numeroDocumento, email
      SPA-->>U: Registro exitoso y acceso a /auth/sign-in
    end
  end
```

## 4. Backend paso a paso

Validaciones, creación de entidades y mapeo de errores del submit. El backstop
`23505` cubre la carrera de duplicados concurrentes: Drizzle envuelve el error de
Postgres en `DrizzleQueryError`, por lo que el handler recorre la cadena
`cause`.

```mermaid
sequenceDiagram
  autonumber
  participant SPA as SignUpPage SPA
  participant API as API Controller
  participant V as validateBody Zod
  participant SVC as AuthService
  participant DB as PostgreSQL
  participant EH as error-handler

  SPA->>API: POST /auth/sign-up (10 campos)
  API->>V: signUpSchema.safeParse(body)

  alt Datos inválidos
    V-->>API: AppError 400 VALIDATION_ERROR
    API->>EH: next(AppError)
    EH-->>API: 400 con details por campo
    API-->>SPA: 400
  else Datos válidos
    V-->>API: res.locals.body saneado
    API->>SVC: signUp(input)
    Note over SVC: Hashea la contraseña con argon2id<br/>antes de abrir la transacción
    SVC->>DB: BEGIN
    SVC->>DB: SELECT persona por numero_documento y por lower(email)

    alt Documento ya registrado
      SVC-->>API: AppError 409 DOCUMENT_ALREADY_REGISTERED
      SVC->>DB: ROLLBACK
      API->>EH: next(AppError)
      EH-->>API: 409
      API-->>SPA: 409 DOCUMENT_ALREADY_REGISTERED
    else Email ya registrado
      SVC-->>API: AppError 409 EMAIL_ALREADY_REGISTERED
      SVC->>DB: ROLLBACK
      API->>EH: next(AppError)
      EH-->>API: 409
      API-->>SPA: 409 EMAIL_ALREADY_REGISTERED
    else Documento y email libres
      SVC->>DB: INSERT persona (datos personales y email)
      DB-->>SVC: persona.id
      SVC->>DB: INSERT usuario (id_persona FK única 1:1, password_hash)
      DB-->>SVC: usuario.id
      SVC->>DB: COMMIT
      SVC-->>API: SignUpResult sin contraseña
      API-->>SPA: 201 con datos públicos
    end
  end

  Note over SVC,DB: Carrera de duplicados concurrentes
  SVC->>DB: INSERT que viola un constraint UNIQUE
  DB-->>SVC: DrizzleQueryError (cause 23505)
  SVC->>DB: ROLLBACK
  API->>EH: next(error)
  EH->>EH: recorre la cadena cause
  alt 23505 con constraint conocido
    EH-->>API: 409 según el constraint
  else Otro error
    EH-->>API: 500 INTERNAL_ERROR sin datos sensibles
  end
  API-->>SPA: respuesta
```

## Efectos en datos

| Entidad   | Operación | Columnas                                                                                                                    |
| --------- | --------- | --------------------------------------------------------------------------------------------------------------------------- |
| `persona` | `INSERT`  | `nombre`, `apellido`, `numero_documento`, `fecha_nacimiento`, `sexo`, `telefono`, `email`, `domicilio`; `fecha_alta`/`fecha_actualizacion` por defecto |
| `usuario` | `INSERT`  | `id_persona` (FK única 1:1 con `persona`), `password_hash`; `fecha_alta`/`fecha_actualizacion` por defecto                    |

- **Lecturas:** `POST /auth/availability` consulta `persona` por
  `numero_documento` y por `lower(email)` (no escribe).
- **Atomicidad:** los dos `INSERT` del registro viven en una sola transacción.
  Si cualquiera falla, se hace `ROLLBACK` y no queda un registro parcial.
- **Restricciones usadas:** `persona.numero_documento` (UNIQUE),
  `persona_email_lower_idx` (índice único sobre `lower(email)`) y
  `usuario.id_persona` (UNIQUE, relación uno a uno).
- **Contraseña:** nunca se almacena en texto plano; se persiste únicamente el
  `password_hash` generado con argon2id.
- **Errores:** `400` (datos inválidos), `409`
  (`DOCUMENT_ALREADY_REGISTERED` / `EMAIL_ALREADY_REGISTERED`) y `500`
  genérico sin información sensible.
