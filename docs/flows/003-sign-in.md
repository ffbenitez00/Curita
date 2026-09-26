# Flujo 003 — Inicio de sesión (sign-in)

**Spec:** [`docs/specs/003-sign-in.md`](../specs/003-sign-in.md)
**Historias previas:**
[`001-sign-up`](./001-sign-up.md), [`002-roles-base`](./002-roles-base.md)

## Actores y precondiciones

- **Usuario:** persona registrada y habilitada, con una `persona` y `usuario`
  creados por 001, y al menos un rol activo (`PACIENTE` global por defecto, roles
  de hospital para staff).
- **SPA (`client`):** páginas y guards de sesión; guarda el JWT en
  `localStorage` (`curita.auth.token`).
- **API (`server`):** `POST /auth/sign-in`, `GET /auth/me`, middlewares
  `requireAuth`/`requireRole`/`requireHospitalAccess`.
- **PostgreSQL:** lectura de `persona`, `usuario`, `usuario_rol`, `rol`,
  `hospital`, `permiso_rol`, `permiso` y `usuario_permiso`.
- **Precondición:** migraciones de 001 y 002 aplicadas (roles sembrados). No hay
  escrituras de datos en esta historia.

## 1. Inicio de sesión exitoso

Credenciales válidas y cuenta habilitada (`usuario.fecha_baja IS NULL`). Se emite
el JWT; el cliente lo guarda y consulta su contexto para resolver el destino
(CA03, CA04, CA05, CA08, CA12).

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant SPA as SignInPage SPA
  participant API as API /auth/sign-in
  participant V as validateBody Zod
  participant SVC as AuthService
  participant H as argon2 Hasher
  participant JWT as lib/jwt.ts
  participant DB as PostgreSQL

  U->>SPA: Ingresa correo y contraseña y envía
  SPA->>SPA: Valida campos obligatorios (CA02)
  alt Campos incompletos
    SPA-->>U: Muestra errores por campo (no llama a la API)
  else Campos completos
    SPA->>API: POST /auth/sign-in { email, password }
    API->>V: signInSchema.safeParse(body)
    alt Body inválido
      V-->>API: AppError 400 VALIDATION_ERROR
      API-->>SPA: 400 con details por campo
      SPA-->>U: Muestra errores por campo
    else Body válido
      V-->>API: res.locals.body saneado
      API->>SVC: signIn({ email, password })
      SVC->>DB: SELECT persona JOIN usuario WHERE lower(email) = ?
      alt Usuario no existe
        DB-->>SVC: sin fila
        SVC->>H: verify(hash dummy, password)
        SVC-->>API: AppError 401 INVALID_CREDENTIALS
        API-->>SPA: 401 genérico (sin revelar el email)
        SPA-->>U: "El correo o la contraseña no son correctos."
      else Usuario existe
        DB-->>SVC: usuario (id, passwordHash, fechaBaja)
        SVC->>H: verify(passwordHash, password)
        alt Contraseña inválida o cuenta inactiva (fecha_baja no nula)
          SVC-->>API: AppError 401 INVALID_CREDENTIALS
          API-->>SPA: 401 genérico (CA04, CA12)
          SPA-->>U: "El correo o la contraseña no son correctos."
        else Credenciales válidas y cuenta habilitada
          SVC->>JWT: sign({ sub: usuarioId }, 8h)
          JWT-->>SVC: accessToken
          SVC-->>API: { accessToken, tokenType, expiresIn }
          API-->>SPA: 200 OK
          SPA->>SPA: setToken(localStorage) (CA05)
          SPA->>API: GET /auth/me (Authorization: Bearer)
          API-->>SPA: 200 contexto (usuario, persona, roles, permisos, hospitales)
          SPA->>SPA: resolveLanding(me) (CA08)
          SPA-->>U: Redirige a /portal, /portal/{id}, /portal/select o /dashboard
        end
      end
    end
  end
```

## 2. Bootstrap de sesión y consulta del usuario autenticado

Al recargar la aplicación, el cliente restaura la sesión desde el token guardado
y consulta `GET /auth/me`. `requireAuth` revalida la firma y el estado de la
cuenta en la base (CA04, CA06, CA07, CA11).

```mermaid
sequenceDiagram
  autonumber
  participant SPA as AuthProvider SPA
  participant API as API /auth/me
  participant MW as requireAuth
  participant JWT as lib/jwt.ts
  participant DB as PostgreSQL

  SPA->>SPA: Al montar, getToken(localStorage)
  alt Sin token
    SPA-->>SPA: status = 'unauthenticated'
  else Con token
    SPA->>API: GET /auth/me (Authorization: Bearer)
    API->>MW: verifica el header
    alt Sin header o formato inválido
      MW-->>API: AppError 401 UNAUTHENTICATED
      API-->>SPA: 401 UNAUTHENTICATED
      SPA->>SPA: clearToken + status = 'unauthenticated'
    else Con Bearer
      MW->>JWT: verify(token)
      alt Firma inválida o token expirado
        JWT-->>MW: error
        MW-->>API: AppError 401 UNAUTHENTICATED
        API-->>SPA: 401 UNAUTHENTICATED
        SPA->>SPA: clearToken + status = 'unauthenticated'
      else Token válido
        JWT-->>MW: { sub: usuarioId }
        MW->>DB: SELECT usuario WHERE id = ? AND fecha_baja IS NULL
        alt Usuario inexistente o inactivo
          DB-->>MW: sin fila
          MW-->>API: AppError 401 UNAUTHENTICATED (CA04)
          API-->>SPA: 401 UNAUTHENTICATED
          SPA->>SPA: clearToken + status = 'unauthenticated'
        else Usuario activo
          DB-->>MW: usuario activo
          MW->>MW: res.locals.auth = { usuarioId }
          API->>DB: persona + roles activos + permisos + hospitales
          DB-->>API: contexto del usuario
          API-->>SPA: 200 { usuario, persona, roles, permisos, hospitales }
          SPA->>SPA: status = 'authenticated' y guarda me
          SPA-->>SPA: resolveLanding(me) para redirecciones
        end
      end
    end
  end
```

## 3. Protección de rutas y acceso hospitalario

Navegación a un área protegida. El frontend decide con `me`; el backend es la
autoridad final. Un `hospital-id` manipulado en la URL no otorga acceso (CA09,
CA10, CA11).

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant R as AppRoutes / Guards
  participant ME as AuthContext (me)
  participant API as API protegida
  participant MW as requireAuth / requireRole / requireHospitalAccess

  U->>R: Navega a /portal/{hospitalId}
  R->>R: RequireAuth: status de sesión
  alt Sin sesión válida
    R-->>U: Redirige a /auth/sign-in (CA11)
  else Sesión válida
    R->>ME: Lee hospitales accesibles
    alt El hospital no está en me.hospitales
      R-->>U: Redirige a resolveLanding(me) (CA09)
    else Hospital autorizado
      R->>API: Solicitud a la funcionalidad hospitalaria
      API->>MW: requireAuth + requireHospitalAccess
      alt Sin sesión o cuenta inactiva
        MW-->>API: 401 UNAUTHENTICATED
        API-->>R: 401 UNAUTHENTICATED
        R-->>U: Redirige a /auth/sign-in
      else Rol/permiso insuficiente
        MW-->>API: 403 FORBIDDEN
        API-->>R: 403 FORBIDDEN
        R-->>U: Informa que no tiene autorización
      else Autorizado
        API-->>R: 200 resultado
        R-->>U: Muestra la funcionalidad
      end
    end
  end
```

> En 003 no existen aún endpoints hospitalarios con lógica de negocio; la cadena
> `requireAuth` + `requireHospitalAccess` se entrega como middleware reutilizable
> y se verifica con tests. El guard del cliente y `me.hospitales` cubren CA09 en
> la navegación.

## 4. Cierre de sesión

El cierre de sesión finaliza la sesión en el cliente; como el JWT es stateless,
no hay revocación server-side. Las rutas protegidas vuelven a exigir
autenticación (CA13).

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant SPA as Área protegida SPA
  participant AUTH as AuthContext
  participant ST as localStorage
  participant QC as TanStack Query

  U->>SPA: Presiona "Cerrar sesión"
  SPA->>AUTH: signOut()
  AUTH->>ST: clearToken()
  AUTH->>QC: queryClient.clear()
  AUTH->>AUTH: status = 'unauthenticated'
  AUTH-->>SPA: Redirige a /auth/sign-in
  U->>SPA: Intenta volver a /portal
  SPA->>AUTH: RequireAuth evalúa status
  AUTH-->>U: Redirige a /auth/sign-in (requiere nueva autenticación)
```

## Efectos en datos

| Entidad | Operación | Detalle                                                        |
| ------- | --------- | -------------------------------------------------------------- |
| —       | solo lectura | `sign-in` y `/auth/me` no crean, modifican ni dan de baja filas |

- **Sin migraciones:** el estado de cuenta se lee de `usuario.fecha_baja`
  (NULL = habilitada).
- **Sin escrituras:** 003 no persiste sesiones ni refresh tokens.
- **Contraseña:** se verifica con argon2id; nunca se registra ni se expone
  (`password`/`password_hash` ausentes de toda respuesta).
- **Errores:** `400 VALIDATION_ERROR`, `401 INVALID_CREDENTIALS` (login),
  `401 UNAUTHENTICATED` (sesión ausente/inválida o cuenta inactiva),
  `403 FORBIDDEN` (rol/hospital), `500 INTERNAL_ERROR` genérico.
