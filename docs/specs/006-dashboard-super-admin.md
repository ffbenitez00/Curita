# 006 — Dashboard de administración global (SUPER_ADMIN)

## Contexto

El inicio de sesión (003) ya resuelve la sesión (`GET /auth/me`) con `roles`,
`permisos` y `hospitales`, y el front (005) ya tiene la primitiva de acceso por
área: `RequireArea area="dashboard"` exige un rol `SUPER_ADMIN` **global**
(`id_hospital IS NULL`) y, si no lo tiene, redirige con `resolveLanding`. La ruta
`/dashboard` existe, pero es un stub: renderiza `SessionPanel` con
"Panel de administración".

Por otro lado, el servidor solo expone el módulo `auth`. La autorización por rol
(`createRequireRole`) existe y está construida en `auth.dependencies.ts`, pero
**nunca se monta**. No hay endpoints administrativos, no hay vistas más allá del
stub y no existe ninguna forma de obtener un usuario `SUPER_ADMIN`.

Esta spec incorpora el **shell persistente** del dashboard administrativo y la
**vista de resumen** en `/dashboard`, apoyándose en datos reales del backend. Las
secciones restantes del sidebar quedan como vistas provisionales y se
especificarán en historias posteriores.

## Objetivo

Habilitar, exclusivamente para `SUPER_ADMIN`, una interfaz de administración
global en `/dashboard` con un layout persistente (sidebar + header + contenido) y
una vista de resumen con información real del sistema, protegida tanto en el
front como en el backend.

## Historia de usuario

> **Como** administrador global del sistema,
> **quiero** acceder a un dashboard administrativo con su propio layout y un
> resumen del estado de la plataforma,
> **para** tener un punto central de acceso a las funcionalidades de
> administración de Curita.

> **Como** administrador global del sistema,
> **quiero** ver información real (hospitales, usuarios, pacientes y actividad
> reciente),
> **para** monitorear el estado de la plataforma sin depender de valores
> estáticos.

## Alcance

**Incluido**

- Layout persistente `DashboardLayout` (Sidebar + Header + área de contenido) que
  se conserva durante la navegación entre secciones.
- Sidebar con la navegación completa propuesta (General / Gestión / Operación /
  Sistema) y resaltado de la opción activa.
- Rutas anidadas bajo `/dashboard`: `hospitales`, `usuarios`, `roles`,
  `pacientes`, `profesionales`, `farmacia`, `auditoria`, `configuracion`.
- Vistas provisionales reutilizables para las ocho secciones restantes.
- Header persistente con marca Curita, breadcrumbs y menú de usuario (HeroUI
  `Dropdown`) con identificación, rol `SUPER_ADMIN` y cierre de sesión.
- Vista de resumen `/dashboard` con indicadores reales, actividad reciente y
  estado de hospitales.
- Componente reutilizable de estados (loading / empty / error / success).
- Endpoint protegido `GET /dashboard/resumen`.
- Middleware `requireRole([SUPER_ADMIN])` montado por primera vez.
- Script de seed `db:seed:super-admin` para asignar el rol global a un usuario
  existente a partir de variables de entorno.
- Stories de Storybook para los componentes presentacionales nuevos.

**Fuera de alcance (non-goals)**

- CRUD de hospitales, usuarios, usuarios-roles, profesionales, farmacia,
  auditoría y configuración (cada sección tendrá su propia spec).
- Tablas y métricas de **turnos** y **alertas** (no existen sus módulos); no se
  muestran indicadores en cero.
- Notificaciones en el header.
- Comportamiento mobile del sidebar (se acuerda solo desktop en esta historia).
- Implementación en `native`.
- Modelo de permisos granular (`permiso`, `permiso_rol`, `usuario_permiso`): el
  control de acceso de esta historia es por rol.
- Edición de la cuenta desde el dashboard (solo se enlaza a la sección
  `configuracion`, que es provisional).

## Criterios de aceptación

### CA-01 — Acceso al dashboard

- Dado un usuario autenticado con rol global `SUPER_ADMIN`, al acceder a
  `/dashboard` el sistema debe mostrar la vista de resumen dentro del
  `DashboardLayout`.

### CA-02 — Restricción de acceso

- Dado un usuario autenticado **sin** rol global `SUPER_ADMIN`, al intentar
  acceder a `/dashboard` el front no debe renderizar la vista administrativa y
  debe redirigir según `resolveLanding(session)`.
- El backend debe rechazar la operación con `403 FORBIDDEN` aunque el front sea
  evadido; el front no es el mecanismo de autorización definitivo.

### CA-03 — Sidebar

- El sidebar debe mostrar, como mínimo, los grupos y opciones: General
  (Dashboard); Gestión (Hospitales, Usuarios, Roles y permisos); Operación
  (Pacientes, Profesionales, Farmacia); Sistema (Auditoría, Configuración).
- La estructura debe definirse en una configuración tipada que permita agregar
  secciones sin modificar el layout.

### CA-04 — Navegación con layout persistente

- Al seleccionar una opción del sidebar, el sistema debe navegar a la ruta
  correspondiente manteniendo el sidebar y el header (no se reconstruyen).
- Cada opción debe apuntar a la ruta definida en §Navegación.

### CA-05 — Estado activo

- La opción correspondiente a la ruta actual debe mostrarse visualmente como
  activa en el sidebar.

### CA-06 — Header

- El header debe mostrar la marca de Curita e identificar al usuario
  autenticado (nombre y email) y su rol `SUPER_ADMIN`, con acceso al menú de
  usuario.

### CA-07 — Cierre de sesión

- Al seleccionar "Cerrar sesión" en el menú de usuario, el sistema debe limpiar
  la sesión y redirigir a `/auth/sign-in`.

### CA-08 — Resumen del dashboard

- `/dashboard` debe mostrar indicadores, actividad reciente y estado de
  hospitales, todos provenientes de `GET /dashboard/resumen`.
- No se permiten valores estáticos en producción: los indicadores se calculan en
  el backend a partir de la base de datos.

### CA-09 — Estado de carga

- Mientras se obtiene información del backend, la vista debe mostrar un estado
  de carga consistente.

### CA-10 — Manejo de errores

- Si la operación falla, la vista debe mostrar un mensaje que identifique que no
  se pudo completar, con opción de reintentar.
- Si no hay registros que mostrar, debe mostrarse un estado vacío consistente.

### CA-11 — Seed de SUPER_ADMIN

- Debe existir un script idempotente `db:seed:super-admin` que, a partir de
  `SUPER_ADMIN_EMAIL`, asigne el rol `SUPER_ADMIN` global a un usuario existente.
- Si el usuario no existe, el script debe finalizar con un mensaje claro y
  código de salida distinto de cero, sin crear datos parciales.
- Reejecutarlo no debe duplicar la asignación.

## Navegación y rutas

```text
/dashboard                    → resumen (DashboardOverview)
/dashboard/hospitales         → SectionPlaceholder
/dashboard/usuarios           → SectionPlaceholder
/dashboard/roles              → SectionPlaceholder
/dashboard/pacientes          → SectionPlaceholder
/dashboard/profesionales      → SectionPlaceholder
/dashboard/farmacia           → SectionPlaceholder
/dashboard/auditoria          → SectionPlaceholder
/dashboard/configuracion      → SectionPlaceholder
```

`SUPER_ADMIN` opera sobre un contexto global: ninguna ruta del dashboard recibe
`hospital-id`. Cuando una operación futura requiera un hospital, se seleccionará
como parte de la operación.

## Arquitectura — server

Se respeta el layering `routes → controllers → services → repositories → db`.
Se crea un módulo por dominio (`dashboard`) con un repositorio de **solo lectura**
que agrega información de varias tablas (read model del overview), sin
contaminar los repositorios de dominio existentes.

```
server/src/
  app.ts                             # monta /dashboard con authenticate
  modules/
    dashboard/
      dashboard.routes.ts            # GET /resumen
      dashboard.controller.ts         # shape de la respuesta, sin lógica
      dashboard.service.ts            # orquesta el read model + tipos de respuesta
      dashboard.repository.ts         # consultas agregadas con Drizzle (solo lectura)
      dashboard.dependencies.ts       # repo + service + requireSuperAdmin
    usuario/usuarioRol.repository.ts  # reutilizado por requireRole
    rol/rol.constants.ts              # ROLES.SUPER_ADMIN
  db/
    seed-super-admin.ts               # script de asignación de rol global
```

Notas:

- `services`/`repositories` no importan Express.
- `dashboard.repository.ts` importa los schemas `hospital`, `usuario`, `persona`
  y `paciente`; es un read model de agregación, por eso vive en el módulo
  `dashboard` en lugar de repartirse entre repositorios de dominio.
- El middleware reutiliza `createRequireRole` (ya existente) con
  `ROLES.SUPER_ADMIN`.

### Rutas

```ts
router.get(
  '/resumen',
  authenticate,
  requireSuperAdmin([ROLES.SUPER_ADMIN]),
  controller.resumen,
);
```

`app.ts` agrega `app.use('/dashboard', createDashboardRouter(...))` después de
`/auth`. `authenticate` sin token → `401 UNAUTHENTICATED`; usuario sin
`SUPER_ADMIN` → `403 FORBIDDEN`.

### Contrato `GET /dashboard/resumen`

Respuesta `200`:

```json
{
  "indicadores": {
    "hospitalesActivos": 5,
    "usuariosActivos": 120,
    "pacientesActivos": 100
  },
  "actividadReciente": [
    {
      "tipo": "usuario",
      "descripcion": "Usuario creado",
      "fecha": "2026-09-27T12:00:00.000Z"
    }
  ],
  "hospitales": [
    { "id": "…", "nombre": "Hospital Central", "activo": true }
  ]
}
```

- `indicadores`: conteos de entidades **activas** (`fecha_baja IS NULL`).
- `actividadReciente`: últimos `fecha_alta` combinados (usuario → "Usuario
  creado", hospital → "Hospital registrado", paciente → "Paciente registrado"),
  ordenados descendente y limitados (p. ej. 5). `tipo` es
  `"usuario" | "hospital" | "paciente"`.
- `hospitales`: `activo` se deriva de `hospital.fecha_baja` (`true` si es nula).
- No se incluyen turnos ni alertas.
- Errores: `401 UNAUTHENTICATED` (sin sesión) y `403 FORBIDDEN` (sin rol), con el
  formato de error estándar del `error-handler`.

### Repositorio (`dashboard.repository.ts`)

- `contarHospitalesActivos(): Promise<number>`
- `contarUsuariosActivos(): Promise<number>`
- `contarPacientesActivos(): Promise<number>`
- `listarHospitalesConEstado(): Promise<{ id; nombre; activo }[]>`
- `listarActividadReciente(limite): Promise<ActividadReciente[]>`

### Seed `db:seed:super-admin`

- Script `server/src/db/seed-super-admin.ts`, script npm
  `"db:seed:super-admin": "tsx src/db/seed-super-admin.ts"`.
- Lee `SUPER_ADMIN_EMAIL` (obligatoria) desde el entorno.
- Busca la persona por email (case-insensitive) y su usuario activo.
- Busca el rol `SUPER_ADMIN`; verifica que no exista una asignación global activa
  antes de insertar `usuario_rol` con `id_hospital = NULL`.
- Idempotente: si ya está asignado, informa y no inserta.
- Si falta la variable o no encuentra el usuario, error claro y `process.exitCode
  = 1`.
- Se agrega `SUPER_ADMIN_EMAIL` a `server/.env.example`.

## Arquitectura — client

Respetando el layering `routes → pages → context/hooks → services → lib`, con
`components` presentacionales:

```
client/src/
  routes/AppRoutes.tsx                    # rutas anidadas bajo /dashboard
  pages/dashboard/DashboardOverview.tsx   # vista /dashboard
  components/dashboard/
    DashboardLayout.tsx                   # Sidebar + DashboardHeader + <Outlet/>
    Sidebar.tsx                           # SidebarHeader | SidebarNavigation | SidebarFooter
    DashboardHeader.tsx                   # Breadcrumbs + UserMenu
    UserMenu.tsx                          # HeroUI Dropdown
    SectionPlaceholder.tsx                # vista provisional reutilizable
    AsyncState.tsx                        # loading/empty/error/success
  hooks/useDashboardResumen.ts            # TanStack Query
  services/dashboard.service.ts           # apiFetch('/dashboard/resumen')
  types/dashboard.ts                      # tipos de la respuesta
  lib/dashboard-nav.ts                    # configuración de grupos/items
```

### Routing

```tsx
<Route element={<RequireAuth />}>
  <Route element={<RequireArea area="dashboard" />}>
    <Route path="/dashboard" element={<DashboardLayout />}>
      <Route index element={<DashboardOverview />} />
      <Route path="hospitales" element={<SectionPlaceholder ... />} />
      <Route path="usuarios" element={<SectionPlaceholder ... />} />
      <Route path="roles" element={<SectionPlaceholder ... />} />
      <Route path="pacientes" element={<SectionPlaceholder ... />} />
      <Route path="profesionales" element={<SectionPlaceholder ... />} />
      <Route path="farmacia" element={<SectionPlaceholder ... />} />
      <Route path="auditoria" element={<SectionPlaceholder ... />} />
      <Route path="configuracion" element={<SectionPlaceholder ... />} />
    </Route>
  </Route>
</Route>
```

- `RequireArea area="dashboard"` no cambia: sigue exigiendo `SUPER_ADMIN` global
  y redirige con `resolveLanding` si no lo tiene.
- `DashboardLayout` es el element de la ruta padre; `Outlet` sólo reemplaza el
  contenido, por lo que sidebar y header persisten.

### Configuración del sidebar (`lib/dashboard-nav.ts`)

```ts
export type NavItem = { label: string; to: string };
export type NavGroup = { title: string; items: NavItem[] };
export const NAV_GROUPS: NavGroup[] = [/* General, Gestión, Operación, Sistema */];
```

Agregar una sección = sumar un `NavItem` y su ruta/página. No se modifica el
layout.

### Componentes

- `DashboardLayout`: `flex min-h-screen`; sidebar de ancho fijo (`w-64`) y
  columna derecha con `DashboardHeader` sticky + `<main>`.
- `Sidebar`: `SidebarHeader` (marca Curita), `SidebarNavigation` (recorre
  `NAV_GROUPS` con `NavLink` para el estado activo) y `SidebarFooter`.
- `DashboardHeader` + `UserMenu`: nombre y email desde `useAuth().session`,
  badge de rol `SUPER_ADMIN`, breadcrumbs derivados del pathname, y `Dropdown`
  de HeroUI con "Configuración de la cuenta" (→ `/dashboard/configuracion`) y
  "Cerrar sesión" (`signOut()` + `navigate('/auth/sign-in', { replace: true })`).
- `AsyncState({ isLoading, isError, isEmpty, onRetry, children })`: `Spinner` en
  carga, `Alert` de error con botón "Reintentar", mensaje vacío; mismo componente
  en todas las vistas.
- `SectionPlaceholder`: usa el mismo shell y muestra el título de la sección y un
  `Empty`/«en construcción».

### Data fetching

- `useDashboardResumen` usa `useQuery` con `queryKey: ['dashboard', 'resumen']` y
  `queryFn` del service; `retry: false` (el 401 lo maneja el `AuthContext`).
- `services/dashboard.service.ts` es el único acceso HTTP, vía `apiFetch`.

## Estados de la interfaz

| Estado  | Comportamiento                                              |
| ------- | ----------------------------------------------------------- |
| Loading | `AsyncState` → `Spinner`                                    |
| Empty   | `AsyncState` → mensaje sin registros / "en construcción"    |
| Error   | `AsyncState` → `Alert` + "Reintentar" (`refetch`)           |
| Success | Contenido real (indicadores, actividad, hospitales)         |

Se mantiene una presentación consistente en todas las vistas del dashboard.

## Extensibilidad

Incorporar una sección nueva requiere únicamente: agregar la ruta anidada, el
`NavItem` en `dashboard-nav.ts` y la vista correspondiente. No se modifica
`DashboardLayout` ni el header.

## Testing

- **server** (Vitest + supertest), en `tests/**/*.test.ts`:
  - `GET /dashboard/resumen` → `200` y contrato esperado con `SUPER_ADMIN`.
  - `GET /dashboard/resumen` sin token → `401 UNAUTHENTICATED`.
  - `GET /dashboard/resumen` con usuario autenticado sin rol → `403 FORBIDDEN`.
  - `dashboard.service`: mapeo de indicadores, actividad y hospitales, con
    repositorio fake.
  - `dashboard.repository`: consultas de conteo/filtros (`fecha_baja IS NULL`) y
    orden de actividad reciente.
  - Se actualizan `auth.dependencies`/`app` si es necesario para inyectar el
    middleware en los tests existentes.
- **client**: stories de Storybook para `Sidebar`, `DashboardHeader`/`UserMenu`,
  `AsyncState` y `SectionPlaceholder` (estados loading/empty/error).
- **Calidad**: `npm run lint` y `npm run typecheck` en `server` y `client`;
  `npm test` en `server`; `npm run format` antes de finalizar.

## Dependencias nuevas

- Ninguna. Se reutilizan React Router, TanStack Query, HeroUI, `apiFetch`,
  Drizzle, Zod/`zod` existente y la infraestructura de autorización.

## Trazabilidad CA ↔ artefactos

| CA    | Artefacto                                                        |
| ----- | ---------------------------------------------------------------- |
| CA-01 | `AppRoutes` + `DashboardLayout` + `DashboardOverview`            |
| CA-02 | Guard `RequireArea` + `requireRole([SUPER_ADMIN])` en el router   |
| CA-03 | `Sidebar` + `lib/dashboard-nav.ts`                               |
| CA-04 | Rutas anidadas bajo `DashboardLayout` (Outlet)                   |
| CA-05 | `NavLink` activo en `SidebarNavigation`                          |
| CA-06 | `DashboardHeader` + `UserMenu`                                   |
| CA-07 | `signOut()` + redirect en `UserMenu`                             |
| CA-08 | `GET /dashboard/resumen` + `dashboard.*` + `useDashboardResumen` |
| CA-09 | `AsyncState` (loading)                                           |
| CA-10 | `AsyncState` (empty/error + retry)                               |
| CA-11 | `db/seed-super-admin.ts` + script npm + `.env.example`           |
