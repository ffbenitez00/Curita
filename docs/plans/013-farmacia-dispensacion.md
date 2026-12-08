# Selector de hospital, panel colapsable sobre el panel, dashboard SUPER_ADMIN completo y farmacia (catálogo · lotes · dispensación por DNI)

> **For agentic workers:** Pasos con checkbox. Ejecutar en orden; detenerse ante cualquier falla y reportarla.

**Goal:** (1) Mostrar el hospital de la sesión y permitir cambiar de hospital cuando los roles abarcan varios, con dos selectores enlazados (Rol + Hospital); (2) mover el botón de colapsar la sidebar al propio panel; (3) que el dashboard de SUPER_ADMIN global muestre KPIs del sistema **y** el acceso rápido que ven los demás roles; (4) completar el módulo de farmacia: catálogo global administrado por rol (alta por farmacéutica/admin, edición/baja solo SUPER_ADMIN), ingreso de lotes por la farmacia, stock por hospital, y un menú del farmacéutico que dispensa por DNI contra recetas disponibles (no vencidas, con unidades pendientes) eligiendo el lote y con el ciclo de estados de receta completo (emisión → disponible, dispensaciones, fin de disponibilidad → consumida).

**Arquitectura:** Mismo patrón en capas. Server: `routes → controllers → services → repositories → db`, autorización por vista activa (`X-Rol-Activo`) en `middleware/authorize.ts`. Client: `routes → pages → context / hooks → services → lib`, componentes presentacionales con stories. Todo esto resuelve sobre tablas existentes (`lote`, `retiro`, `receta`, `estado_receta`, `farmaco`, `principio_activo`, `excipiente`): **no hay migraciones**.

**Decisiones cerradas:**
- Selector de hospital: **dos dropdowns enlazados** (Rol y Hospital) que reemplazan al dropdown combinado de vistas; recorren el mismo espacio de pares asignados. Cambiar uno conserva el otro si el par es válido, si no salta al primer par válido. Si hay un solo rol o un solo hospital, ese selector no se monta. Se mantiene `compacto` (modo iconos) y el chip del header (`etiquetaDeVista` = `ROL · hospital`).
- Botón de colapsar: se mueve del header al `SidebarHeader` (solo escritorio).
- Dashboard: la vista SUPER_ADMIN global muestra KPIs del sistema + grilla de acceso rápido debajo (misma que el resto de los roles).
- Roles de farmacia: dispensan FARMACEUTA, HOSPITAL_ADMIN y SUPER_ADMIN (este último eligiendo el hospital vía `permitirAlcanceGlobal`; los otros dos solo en su hospital). Alta de fármacos, principios activos y excipientes: los tres; **edición y baja: solo SUPER_ADMIN global**. Alta inline de PA/excipientes desde el modal de fármaco.
- Dispensación por receta: el farmacéutico **elige el lote** (lotes disponibles del fármaco en el hospital, ordenados por vencimiento) y descuenta en una transacción con el movimiento de stock ligado a la receta; `receta` pasa a `consumida` automáticamente al agotar las unidades pendientes (fin de disponibilidad). Dispensaciones parciales permitidas. Se mantiene el cambio manual de estados (`POST /recetas/:id/estados`). El retiro directo por lote (`POST /lotes/:id/retiros`) se elimina: los lotes no se dispensan por sí solos, no hay salida de stock sin receta.
- Receta utilizable: estado `disponible`, `fechaVencimiento` no pasada (si está seteada; al detectarse vencida se registra el estado `vencida`) y `unidadesPendientes > 0` (cuando `unidades` es null, sin tope).
- Emisión de recetas por el médico: nueva página/ruta `Emitir receta` (el endpoint `POST /recetas` ya existe).
- Seeds: lotes con stock por hospital y recetas de ejemplo (una con dispensaciones parciales, una vencida), idempotentes, con test de consistencia.

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Vitest + supertest · React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3, TanStack Query v5, React Router v8.

**Referencia de formato:** `docs/plans/012-dashboard-rol-activo.md`.

**Nota de ejecución:** sin commits (working tree). No ejecutar `git add` / `git commit`.

---

## Bloque 1 — Vista: hospital visible + selector de hospital

- [x] `client/src/components/dashboard/VistaSelector.tsx`: dos dropdowns enlazados **Rol** y **Hospital** derivados de `vistasDeSession`:
  - Roles únicos (por `idRol` + nombre) y hospitales únicos (con la opción "Global" para la vista sin hospital).
  - Al elegir un rol: conservar el hospital actual si el par es una vista válida; si no, primera vista del nuevo rol.
  - Al elegir un hospital: conservar el rol actual si el par es válido; si no, primera vista del nuevo hospital.
  - Con un solo rol o un solo hospital ese dropdown no se monta; con una sola vista todo, no se monta nada (como hoy). PACIENTE intacto.
  - Se mantienen `className`, `compacto` y el chip de `etiquetaDeVista` en el header.
- [x] Stories de `DashboardHeader` actualizadas: vista única (sin selector), multi-rol mismo hospital, multi-hospital (dos selectores enlazados). `decorators.tsx`: `withVista` parametrizable + contextos de las variantes.
- **Gate:** client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 2 — Botón de colapsar el panel, sobre el panel

- [x] `client/src/components/dashboard/Sidebar.tsx`: `SidebarHeader` recibe `onToggleMinimizada` y monta el toggle `PanelLeftClose`/`PanelLeftOpen` (solo escritorio). En modo iconos el header se apila (`flex-col`) para que quepan logo + toggle en `w-16`; el panel sigue sticky `h-screen`.
- [x] `client/src/components/dashboard/DashboardHeader.tsx`: se quita el toggle de minimizar y su prop `onToggleMinimizada` (queda `Menu` móvil + título + selectores + UserMenu). `DashboardHeader` conserva `minimizada` para el `VistaSelector` compacto y `DashboardLayout` conserva el estado `minimizada` persistido, ahora conectado al `Sidebar`.
- [x] Stories de `DashboardSidebar` / `DashboardHeader` ajustadas.
- **Gate:** client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 3 — Dashboard SUPER_ADMIN: KPIs + accesos

- [x] `client/src/pages/dashboard/DashboardOverview.tsx`: cuando `esSuperAdminGlobal`, renderiza el bloque de KPIs (indicadores + actividad + hospitales) y debajo la grilla de acceso rápido (la misma del resto de los roles, `filtrarNavGrupos` sin el ítem Dashboard) bajo el subtítulo "Accesos rápidos". Subtítulo "Resumen general del sistema".
- [x] Story `ResumenSuperAdmin`: muestra KPIs + accesos (sesión `sesionSuperAdmin` con los permisos de nav).
- **Gate:** client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 4 — Farmacia: gates y permisos por rol

- [x] `server/src/modules/lote/lote.dependencies.ts`: `ROLES.FARMACEUTA` en `loteRequireHospital`; `loteRequireAdmin` (ingreso de lotes) pasa a `[HOSPITAL_ADMIN, SUPER_ADMIN, FARMACEUTA]`; `loteRequireOperacionFarmacia` (operaciones de farmacia: dispensación y cambios de estado) suma `ROLES.FARMACEUTA` (junto a HOSPITAL_ADMIN, SUPER_ADMIN, MEDICO y ENFERMERO). Las opciones de autorización se exportan (`loteOpciones`) para testear la config real.
- [x] `server/src/modules/farmaco/farmaco.dependencies.ts`: `farmacoRequireAdmin` pasa a `[HOSPITAL_ADMIN, SUPER_ADMIN, FARMACEUTA]`; nuevo `farmacoRequireAdminGlobal` (solo SUPER_ADMIN global) para edición/baja de catálogo. Opciones exportadas (`farmacoOpciones`).
- [x] `server/src/db/seeds/permisos.ts`: la matriz FARMACEUTA suma `recetas.dispensar`. No existe `lotes.despachar`: los lotes no se dispensan por sí solos, la salida de stock siempre va ligada a una receta.
- [x] Tests de contrato: FARMACEUTA lista lotes/recetas, recibe lotes, dispensa por receta y queda 403 fuera de su hospital; SUPER_ADMIN global opera en cualquier hospital con `hospitalId` (`tests/farmacia-gates.test.ts`).
- **Gate:** server `test` + `typecheck` + `lint` + `format` → verde.

## Bloque 5 — Catálogo: alta por los tres; edición y baja solo SUPER_ADMIN

- [x] `server/src/modules/farmaco/farmaco.routes.ts`: `PATCH`/`DELETE` `/farmacos/:id` (baja lógica `fecha_baja`), y alta/edición/baja de `/principios-activos` y `/excipientes`. Alta → `farmacoRequireAdmin` + `farmacos.gestionar`; edición/baja → `farmacoRequireAdminGlobal` + `farmacos.gestionar`.
- [x] `farmaco.schemas.ts`: schemas de actualización (`actualizarFarmacoBodySchema`, etc.); `service`/`repository`: `actualizarFarmaco`, `darDeBajaFarmaco` y análogos para PA/excipientes con errores FK traducidos.
- [x] `client/src/hooks/useFarmacos.ts`: mutations `useActualizarFarmaco`, `useDarDeBajaFarmaco` (+ alta/edición/baja de PA/excipientes inline desde el modal).
- [x] Tab **Catálogo** de `Farmacia.tsx`: acciones editar/baja visibles solo en vista SUPER_ADMIN global; `FarmacoFormModal` con modo edición y alta inline de PA/excipientes.
- [x] Stories de `FarmacoFormModal` (edición) y `FarmacosTable` (acciones de admin).
- **Gate:** server `test` + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 6 — Stock por fármaco y lotes disponibles del hospital

- [x] `server/src/modules/lote/`: `GET /lotes/stock?hospitalId&idFarmaco` (gate `requireHospital` + `lotes.ver`): lotes `disponibles` con `cantidadDisponible > 0` ordenados por `fechaVencimiento` asc → `[{id, fechaVencimiento, cantidadDisponible}]` + `totalDisponible`.
- [x] `client/src/hooks/useLotes.ts`: `useStockLoteFarmaco(hospitalId, idFarmaco)`.
- **Gate:** server `test` + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 7 — Receta utilizable: vencimiento y unidades pendientes

- [x] `server/src/modules/lote/lote.repository.ts`: `listarRecetas`/`obtenerReceta` calculan `unidadesPendientes = unidades - Σ retiros` (LEFT JOIN agrupado; `null` si `unidades IS NULL`).
- [x] `lote.service.ts` `exigirRecetaUtilizable`: `fechaVencimiento` pasada → registrar estado `vencida` + 409 `RECETA_VENCIDA`; `unidadesPendientes === 0` → 409 `RECETA_SIN_RETIROS`.
- [x] `lote.schemas.ts`: `listarRecetasQuerySchema` + `estado` opcional.
- [x] `client/src/types/receta.ts` + `unidadesPendientes`; `useRecetas` + `estado`; columna "Pendientes" en `RecetasTable`.
- **Gate:** server `test` + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 8 — Menú del farmacéutico: dispensación por DNI

- [x] `server/src/modules/lote/`: `POST /recetas/:id/dispensaciones` (gate `requireHospital` + `requireOperacionFarmacia` —con FARMACEUTA— + `requirePermiso(['recetas.dispensar'])`). Body `{hospitalId, idLote, cantidad}`. Servicio transaccional con el movimiento de stock ligado a la receta y auto `consumida` al agotar pendientes. Errores 409: `STOCK_INSUFICIENTE`, `LOTE_NO_DISPONIBLE`, `RECETA_VENCIDA`, `RECETA_SIN_RETIROS`, `CANTIDAD_EXCEDE_RECETA`, `FARMACO_NO_COINCIDE`, `RECETA_NO_COINCIDE`.
- [x] `client/src/pages/dashboard/Farmacia.tsx`: tab **«Dispensar»** (visible con `recetas.dispensar`) + `components/farmacia/DispensarPanel.tsx`: DNI → recetas disponibles del paciente → elegir receta → lotes del fármaco en el hospital → cantidad → confirmar (mutation `useDispensarReceta`, invalida `lotes` / `recetas` / `lotes/stock`).
- [x] Stories de `DispensarPanel`.
- **Gate:** server `test` + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 9 — Emisión de recetas por el médico

- [x] `client/src/lib/dashboard-nav.ts`: ítem **"Emitir receta"** → `/dashboard/recetas/emitir`, `roles: ['SUPER_ADMIN', 'MEDICO']`, `permiso: 'recetas.emitir'`.
- [x] Ruta nueva + `pages/dashboard/EmitirReceta.tsx` + `components/recetas/RecetaForm.tsx`: buscar paciente por DNI, elegir fármaco, unidades/dosis/descripción/fechaVencimiento → `useCrearReceta` → `POST /recetas` (`idPersona` = persona del actor autenticado; `hospitalId` = hospital de la vista activa).
- [x] Stories de `RecetaForm`.
- **Gate:** client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.

## Bloque 10 — Seeds: lotes y recetas de ejemplo

- [x] `server/src/db/seeds/farmacia.ts`: lotes en los hospitales sembrados (con stock, uno vencido, uno consumido), idempotente.
- [x] `server/src/db/seeds/recetas.ts` (nuevo): recetas del médico demo a un paciente con DNI conocido: `disponible` con pendientes > 0, una con retiros parciales y una vencida. Idempotente.
- [x] `server/src/db/seeds/usuarios.ts`: un farmacéutico por hospital; `pacientes.ts`: tres pacientes más.
- [x] `tests/seed-stock.test.ts` (nuevo): consistencia de lotes y recetas (referencias válidas, cantidades coherentes).
- [x] Gate manual: `npm run db:seed` ×2 (idempotente).
- **Gate:** server `test` + `typecheck` + `lint` + `format` → verde.

## Bloque 11 — Tests y cierre

- [x] Server: contrato completo de farmacia (lotes, stock, dispensación por receta con casos felices y errores, emisión y estados de receta) → `npm test` (48 archivos / 817 tests) + `typecheck` + `lint` + `format`.
- [x] Client: `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde.
- [x] `docker compose up --build -d` healthy (db/server/client Up; server `(healthy)`).
- [x] Smoke por API (desvío: el browser no está disponible en esta sesión) → `TODO OK` (19/19).
  - FARMACEUTA (vista de hospital): listar lotes, `GET /lotes/stock`, recetas del paciente demo, `POST /recetas/:id/dispensaciones` con lote elegido → stock baja, dispensación parcial no consume y `receta` → `consumida` al agotar; 403 con hospital ajeno.
  - MEDICO: emite receta vía API (`201`) y el FARMACEUTA la dispensa después (`201`, `consumida=true`).
  - SUPER_ADMIN global: alta de fármaco, `PATCH`/`DELETE` de catálogo.
  - Receta vencida → `409 RECETA_VENCIDA` (código de contrato verificado).
  - Los casos restantes (ingreso de lote, FARMACEUTA sin `recetas.dispensar`, receta sin pendientes, dispensación de SUPER_ADMIN en otro hospital) quedan cubiertos por la suite automática del bloque 11 (48 archivos / 817 tests).

Sin commits (nota de ejecución del plan): los cambios quedan sin commitear en la rama `feat/gestion-usuarios` a propósito.