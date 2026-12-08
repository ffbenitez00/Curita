# Flujo 002 — Roles base y asignación por defecto

**Spec:** [`docs/specs/002-roles-base.md`](../specs/002-roles-base.md)
**Modelo:** [`docs/models/usuario_rol`](../models/usuario_rol/usuario_rol.sql),
[`docs/models/rol`](../models/rol/rol.sql),
[`docs/models/paciente`](../models/paciente/paciente.sql)

## Actores y precondiciones

- **Migración (`db:migrate`):** aplica el cambio de esquema, el seed de roles y
  el backfill.
- **Persona:** visitante sin cuenta que completa el registro.
- **SPA (`client`):** wizard de onboarding en `/auth/sign-up` (sin cambios).
- **API (`server`):** `POST /auth/sign-up` con arquitectura layered.
- **PostgreSQL:** persistencia de `persona`, `usuario`, `usuario_rol` y
  `paciente`.

## 1. Migración: esquema y seed de roles

El cambio de esquema convierte las tablas de asignación a UUID PK y habilita
`id_hospital` nulo. El seed es idempotente (CA01, CA03, CA05).

```mermaid
sequenceDiagram
  autonumber
  participant MIG as db:migrate
  participant DB as PostgreSQL

  MIG->>DB: ALTER usuario_rol/usuario_permiso (id PK, id_hospital nullable)
  MIG->>DB: CREATE UNIQUE INDEX ... NULLS NOT DISTINCT WHERE fecha_baja IS NULL

  loop 7 roles iniciales
    MIG->>DB: INSERT rol (nombre, descripcion) ON CONFLICT (nombre) DO NOTHING
    alt rol ya existe
      DB-->>MIG: sin cambios
    else rol nuevo
      DB-->>MIG: fila insertada
    end
  end

  Note over MIG,DB: Reaplicar el seed no duplica ni falla (idempotente)
```

## 2. Migración: backfill de usuarios sin rol

Asigna `PACIENTE` global a los usuarios existentes que no tienen ninguna
asignación activa (CA09).

```mermaid
sequenceDiagram
  autonumber
  participant MIG as db:migrate
  participant DB as PostgreSQL

  MIG->>DB: SELECT usuario sin asignación activa (fecha_baja IS NULL)
  loop cada usuario sin rol
    MIG->>DB: INSERT usuario_rol (id_usuario, PACIENTE, id_hospital = NULL) ON CONFLICT DO NOTHING
  end
  Note over MIG,DB: Usuarios con alguna asignación activa quedan intactos
```

## 3. Registro end-to-end con asignación por defecto

Confirmación del registro y creación de las cuatro entidades dentro de una única
transacción (CA06, CA07, CA08, CA10). Se mantiene el comportamiento de 001 para
duplicados.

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

      SVC->>DB: SELECT rol WHERE nombre = 'PACIENTE'
      alt Rol PACIENTE no sembrado
        DB-->>SVC: sin fila
        SVC-->>API: AppError 500 REQUIRED_ROLE_MISSING
        SVC->>DB: ROLLBACK
        Note over SVC,DB: No queda persona ni usuario parcial
        API-->>SPA: 500 INTERNAL_ERROR genérico
      else Rol PACIENTE presente
        DB-->>SVC: rol.id
        SVC->>DB: INSERT usuario_rol (id_usuario, id_rol, id_hospital = NULL)
        SVC->>DB: INSERT paciente (id_persona, obra_social = NULL)
        SVC->>DB: COMMIT
        Note over SVC,DB: Los cuatro INSERT confirman o ninguno (atómico)
        SVC-->>API: SignUpResult sin contraseña
        API-->>SPA: 201 id, personaId, nombre, apellido, numeroDocumento, email
        SPA-->>U: Registro exitoso y acceso a /auth/sign-in
      end
    end
  end
```

## 4. Semántica de alcance del rol

`id_hospital NULL` representa una asignación global; con valor, una asignación
dentro de ese hospital. La lectura combinada es la que consumirá el inicio de
sesión (003).

```mermaid
sequenceDiagram
  autonumber
  participant APP as Aplicación
  participant DB as PostgreSQL

  Note over APP,DB: Un mismo usuario puede acumular asignaciones
  APP->>DB: SELECT usuario_rol WHERE id_usuario = U
  DB-->>APP: (U, PACIENTE, NULL)
  DB-->>APP: (U, MEDICO, Hospital A)
  DB-->>APP: (U, RECEPCIONISTA, Hospital B)

  alt Asignación con id_hospital NULL
    Note over APP: Rol global · aplica en todo el sistema
  else Asignación con id_hospital
    Note over APP: Rol de staff · aplica solo en ese hospital
  end
```

## Efectos en datos

| Entidad       | Operación | Columnas                                                                                                  |
| ------------- | --------- | --------------------------------------------------------------------------------------------------------- |
| `rol`         | `INSERT`  | 7 roles iniciales (`nombre`, `descripcion`); `ON CONFLICT (nombre) DO NOTHING`                            |
| `usuario_rol` | `INSERT`  | Backfill: `id_usuario`, `id_rol` de `PACIENTE`, `id_hospital = NULL`; solo usuarios sin asignación activa |
| `persona`     | `INSERT`  | Datos personales y email (igual que 001)                                                                  |
| `usuario`     | `INSERT`  | `id_persona` (FK única 1:1), `password_hash` (igual que 001)                                              |
| `usuario_rol` | `INSERT`  | Registro: `id_usuario`, `id_rol` de `PACIENTE`, `id_hospital = NULL`                                      |
| `paciente`    | `INSERT`  | Registro: `id_persona` de la persona creada, `obra_social = NULL`                                         |

- **Esquema:** `usuario_rol` y `usuario_permiso` pasan a `id` UUID PK; `id_hospital`
  deja de ser `NOT NULL`.
- **Atomicidad:** los cuatro `INSERT` del registro viven en una sola
  transacción. Si falla la resolución del rol o cualquiera de los inserts, se
  hace `ROLLBACK` y no queda un registro parcial.
- **Restricciones usadas:** `rol.nombre` (UNIQUE) para resolver `PACIENTE`;
  índice único parcial `usuario_rol_asignacion_activa_idx`
  (`NULLS NOT DISTINCT WHERE fecha_baja IS NULL`); `persona.numero_documento` y
  `persona_email_lower_idx` (UNIQUE) como en 001.
- **Backfill:** idempotente vía `NOT EXISTS` de asignaciones activas +
  `ON CONFLICT DO NOTHING`.
- **Contraseña:** sin cambios; nunca en texto plano.
- **Errores:** `400` (datos inválidos), `409`
  (`DOCUMENT_ALREADY_REGISTERED` / `EMAIL_ALREADY_REGISTERED`), `500`
  (`REQUIRED_ROLE_MISSING` o genérico) sin información sensible.
