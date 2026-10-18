# Dashboard por rol activo, redirecciones unificadas y poblamiento farmacéutico

> **For agentic workers:** Pasos con checkbox. Ejecutar en orden; detenerse ante cualquier falla y reportarla.

**Goal:** (1) Unificar todas las redirecciones post-login hacia `/dashboard` y eliminar el área `/portal`; (2) adaptar el dashboard dinámicamente al rol en uso (verificación + ajustes: chip de rol activo, KPIs por vista, panel a altura completa y sidebar minimizable a iconos); (3) autorizar **exclusivamente por el rol seleccionado** (header `X-Rol-Activo`, ignorando los demás roles y los permisos directos), con aviso UX cuando el usuario tiene el rol pero no lo tiene seleccionado; (4) ampliar el catálogo farmacéutico sembrado (fármacos, principios activos, excipientes y contraindicaciones).

**Arquitectura:** Mismo patrón en capas del repo. Server: `routes → controllers → services → repositories → db`, con la autorización concentrada en `middleware/authorize.ts` (leyendo el header `X-Rol-Activo`). Client: `routes → pages → context / hooks → services → lib`, componentes presentacionales con stories. La sesión pasa a traer permisos **por rol** (`SessionRol.permisos`) y deja de traer la unión `permisos`.

**Decisiones cerradas:**
- El rol activo viaja en cada request autenticado bajo el header **`X-Rol-Activo`**, con valor = id de vista (`${idRol}:${idHospital|global}`, el mismo formato de `idVista`): el mismo rol en dos hospitales son dos vistas distintas.
- Los permisos directos (`usuario_permiso`) **se ignoran** para autorizar: solo cuentan los del rol seleccionado.
- El área `/portal` se elimina entera del client (rutas y páginas); `SessionPanel` se conserva porque lo usa `pages/SinAcceso.tsx`.
- Aviso de rol no seleccionado: **banner en-ruta** (CTA "Cambiar a `<rol>`") y **toast con confirmación** para un 403 `ROL_NO_SELECCIONADO` de una mutación.
- Dashboard: chip con el rol activo en el header, KPIs solo para la vista SUPER_ADMIN global, quick-access para el resto, sidebar `h-screen`/sticky con modo minimizado (iconos sin texto, persistido en `localStorage`).

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Vitest + supertest · React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3, TanStack Query v5, React Router v8.

**Referencia de formato:** `docs/plans/011-gestion-hospitales.md`.

**Nota de ejecución:** sin commits (working tree). No ejecutar `git add` / `git commit`.

---

## Bloque 1 — Redirecciones unificadas a `/dashboard`

- [x] `client/src/lib/vista-utils.ts`: `homeDeVista` → siempre `/dashboard` (se elimina la rama `PACIENTE → /portal`).
- [x] `client/src/lib/landing.ts`: `resolveLanding` → `/dashboard` para todo usuario autenticado (se eliminan las ramas de SUPER_ADMIN/PACIENTE; sin arbolito de rol no aplica porque se resuelve siempre).
- [x] `client/src/routes/guards.tsx`: `Area` queda sin `'portal'`; `puedeAcceder('dashboard')` → `true` para todo autenticado (el acceso fino lo dan los `RequirePermiso` por ruta). Se eliminan `tieneRolGlobal`/`tieneVistaStaff` y el import `ROLES_STAFF` si quedan sin uso.
- [x] `client/src/routes/AppRoutes.tsx`: se eliminan la ruta `/portal`, el área `RequireArea area="portal"` y el import de `PatientPortal`.
- [x] Se borran `client/src/pages/portal/PatientPortal.tsx`, `HospitalSelect.tsx` y `HospitalPortal.tsx`.
- [x] `client/src/context/VistaContext.tsx`: `cambiarVista` navega a `homeDeVista(vista)` → ya desemboca en `/dashboard` (sin cambio de código, queda verificado).
- [x] Verificado: `SessionPanel` sigue en uso desde `pages/SinAcceso.tsx` (no se borra).
- [x] `client/eslint.config.js`: se configura `no-unused-vars` con `argsIgnorePattern`/`varsIgnorePattern: '^_'` (el repo ya usa el prefijo `_` en `FarmacoFormModal` y `useLotes`).
- **Gate:** client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 2 — Sesión con permisos por rol (server + client + native)

- [x] `server/src/modules/permiso/permiso.repository.ts`: agregar `listarNombresAgrupadosPorRol(idsRol)` → `Map<idRol, string[]>` (una query con join y agrupación) para servir la sesión y el middleware del Bloque 3.
- [x] `server/src/modules/auth/auth.service.ts`: `SessionRol` gana `permisos: string[]`; `Session` pierde la unión `permisos`; `getSession` deja de consultar `usuario_permiso` (directos ignorados) y arma los permisos por rol con el método agrupado; `AuthDependencies` pierde `usuarioPermisoRepository` (se quita también del wiring en `auth.dependencies.ts`).
- [x] Tests `auth-service.test.ts` / `auth-routes.test.ts`: shape nuevo de sesión (roles con permisos, sin unión). Desvío: `permiso-service.test.ts` suma el mock del método nuevo para el typecheck.
- [x] `client/src/types/auth.ts`: `SessionRol.permisos`; `Session` sin `permisos`.
- [x] `native/src/types/auth.ts`: mismos ajustes de tipos (runtime intacto; `landing.ts` nativo queda fuera de alcance).
- [x] Consumidores client migrados: `hooks/useTienePermiso.ts` (lee `SessionRol.permisos` del rol de la vista activa vía `useVista()`), `routes/guards.tsx` (`RequirePermiso` evalúa sobre el rol activo), `stories/decorators.tsx` (`SESION_MOCK`, `withVistaYSesion`, `sesionAdminHospital`).
- **Gate:** server `test` (747) + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format`; native `lint` + `typecheck` → verde.

## Bloque 3 — Autorización por rol activo en el server (`X-Rol-Activo`)

- [x] `client/src/lib/rol-activo.ts` (nuevo): holder respaldado en `localStorage` (`curita.rol.activo`), escrito por `VistaProvider` al cambiar la vista; valor = `idVista`.
- [x] `client/src/lib/http.ts`: agregar header `X-Rol-Activo` en cada `apiFetch` cuando hay vista activa (los endpoints `/auth/*` no lo exigen).
- [x] `server/src/middleware/authorize.ts`: helper que parsea el header (`idRol:idHospital`) y valida que la asignación exacta exista activa en `usuario_rol` → escribe `res.locals.vistaActiva` (el `rolNombre` de la vista ES el rol activo).
- [x] `createRequireActor`: `actor.roles` = solo el rol activo; alcance de hospital validado contra la vista activa (o global con `permitirAlcanceGlobal`).
- [x] `createRequirePermiso`: compone permisos solo del rol activo (nunca directos); sin header o vista inválida → 403. Si el rol activo no tiene el permiso pero otro rol asignado sí → 403 `ROL_NO_SELECCIONADO` con `details.rolesSugeridos` (`field:'rolSugerido'`, `message` = idVista, mapeado a nombre por el client con la sesión). Si ninguno lo tiene → `PERMISO_INSUFICIENTE` (como hoy).
- [x] `createRequireGlobalRole` / `createRequireRole` / `createRequireHospitalAccess`: adaptados a la vista activa (p. ej. `dashboardRequireRole` valida SUPER_ADMIN de la vista activa).
- [x] Rutas `/auth/*` sin cambios (solo `authenticate`).
- [x] Tests `authorize-middleware.test.ts` + `tests/helpers/requirePermiso.ts` actualizados; casos nuevos: 200 con vista correcta, 403 sin header, 403 vista ajena, 403 `ROL_NO_SELECCIONADO` con sugerencias, directo ignorado. Desvíos: se eliminó `usuarioPermiso.repository.ts` (quedó sin consumidores) y `listarNombresPorRoles` (reemplazado por el agrupado); headers agregados a usuario/turno/lote/condicion `-routes` y a `middleware-auth.test.ts`.
- **Gate:** server `test` (751) + `typecheck` + `lint` + `format` → verde.

## Bloque 4 — Client: permisos del rol activo + aviso de rol no seleccionado

- [x] `client/src/hooks/useTienePermiso.ts`: lee `session.roles.find(r => r.id === vistaActiva.idRol)?.permisos ?? []` (usa `useVista()`; todos sus consumidores viven dentro de `DashboardLayout`/`VistaProvider`). Se migró en el Bloque 2 (queda verificado acá).
- [x] `client/src/routes/guards.tsx` (`RequirePermiso`): rol activo con permiso → `Outlet`; otro rol lo tiene → banner en-ruta `RolNoSeleccionado` con las idVista de los roles que cubren; ninguno → `resolveLanding`.
- [x] `client/src/components/dashboard/RolNoSeleccionado.tsx` (nuevo): banner con las vistas sugeridas y CTA "Cambiar a `<rol>`" → `cambiarVista(idVista)` (mismo flujo que el selector del header).
- [x] 403 `ROL_NO_SELECCIONADO` de mutaciones → toast warning con CTAs: `Toast` gana `rolesSugeridos`, el contenedor los resuelve a etiquetas con la sesión y cada CTA pide el cambio por evento (`lib/vista-event.ts`) que `VistaProvider` escucha y aplica con `cambiarVista`. Los 10 hooks de mutación usan el helper único `lib/toast-errores.ts#toastDeError`.
- [x] Stories: `RolNoSeleccionado` (con/varias/sin sugerencias) + caso de `Sidebar` con rol sin permiso (`SinPermisos` ya existía) + botón "Rol no seleccionado" en `Toast.stories`.
- **Gate:** client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 5 — Dashboard adaptado por rol + sidebar minimizable

- [x] `DashboardHeader.tsx`/`DashboardLayout.tsx`: chip `rolLabel` = rol activo (`vistaActiva.nombre` vía `etiquetaDeVista`, con hospital cuando aplica), no solo SUPER_ADMIN. El header ahora vive dentro de `VistaProvider` (el layout lo subió) y el toggle de minimizar vive en el header (solo escritorio).
- [x] `pages/dashboard/DashboardOverview.tsx`: KPIs + actividad solo en vista SUPER_ADMIN global (el hook `useDashboardResumen` suma `enabled` y `staleTime: 5min`; el resto no llama `/dashboard/resumen` → evita 403); roles staff ven quick-access derivado de `filtrarNavGrupos` (cards con icono + link, sin el item Dashboard).
- [x] `Sidebar.tsx`: panel a altura completa en escritorio (`lg:sticky lg:top-0 lg:h-screen`) y modo minimizado (`curita.sidebar.minimizada`, estado en `DashboardLayout`): `lg:w-16`, iconos con `title`/`aria-label`, labels `sr-only`, títulos de grupo ocultos y footer sin texto; toggle en el header; variante móvil intacta (siempre con etiquetas); `VistaSelector` con prop `compacto` (solo icono + chevron, label `sr-only`).
- [x] Stories: `Sidebar` minimizado, header con rol activo (predeterminado + minimizada), Overview por rol (`AccesoRapidoStaff` y `ResumenSuperAdmin` con el resumen sembrado en el cache).
- **Gate:** client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 6 — Poblamiento farmacéutico

- [x] `server/src/db/seeds/farmacia.ts`: ampliado — `PRINCIPIOS_ACTIVOS_SEED` (11: +Dipirona, Omeprazol, Losartán, Metformina, Salbutamol, Ácido acetilsalicílico, Amoxicilina+clavulánico), `EXCIPIENTES_SEED` (9: +celulosa microcristalina, croscarmelosa, dióxido de titanio, talco, povidona, hipromelosa), `FARMACOS_SEED` (11: presentaciones con PA/excipientes y contraindicaciones nuevas).
- [x] `server/src/db/seeds/catalogo.ts`: `CONDICIONES_SEED` suma las referenciadas (úlcera péptica, insuficiencia renal, embarazo, hipotensión arterial, hemorragia gastrointestinal).
- [x] Test de consistencia del seed (`tests/seed-farmacia.test.ts`, nuevo): todo `contraindicadoEn` existe en `CONDICIONES_SEED`; todo `contraindicadoCon` referencia otro fármaco del propio seed (pares únicos, nunca a sí mismo); PA/excipientes referenciados existen; límites del esquema. `seed-data.test.ts` sin cambios.
- [x] Gate manual: `npm run db:seed` ×2 (idempotente: segunda corrida 0 insertados).
- **Gate:** server `test` (760) + `typecheck` + `lint` + `format` → verde.

## Cierre

- [x] `docker compose up --build -d` healthy (db/server/client Up; server `(healthy)`).
- [x] Smoke del flujo (por API; el browser no está disponible en esta sesión — se anota el desvío):
  - `admin@curita.com` (SUPER_ADMIN global) + `X-Rol-Activo` → `GET /dashboard/resumen` 200 con KPIs (5 hospitales, 9 usuarios, 7 pacientes).
  - `admin-hospital@curita.com` → `GET /dashboard/resumen` 403 FORBIDDEN (no SUPER_ADMIN global): su `/dashboard` usa la vista adaptada (quick-access).
  - `medico@curita.com` → `GET /turnos` 200 y `GET /farmacos` 200 con su vista de hospital (autorización por rol activo end-to-end); `GET /dashboard/resumen` y `GET /hospitales` 403.
  - Sin `X-Rol-Activo` → 403 `ROL_NO_SELECCIONADO` ("Seleccioná la vista correspondiente" → aviso UX en-ruta/toast).
  - `/portal` no existe en `client/src/routes` → 404 NotFound.
  - `db:seed` ×2 idempotente; sin duplicados de `nombre_comercial` en `farmaco`.

Sin commits (nota de ejecución del plan): los ~410 cambios quedan sin commitear en la rama `feat/gestion-usuarios` a propósito.