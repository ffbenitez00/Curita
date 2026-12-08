# Vistas del dashboard: Pacientes, Profesionales, Farmacia y Hospitales con alta

> **For agentic workers:** Pasos con checkbox. Ejecutar en orden; detenerse ante cualquier falla y reportarla.

**Goal:** Reemplazar los placeholders "Sección en construcción" del dashboard por vistas funcionales: **Hospitales** (listado completo, alta y edición de hospitales, con `minutos_tolerancia` default 0), **Pacientes** (módulo server nuevo + listado/búsqueda/ficha/alta), **Profesionales** (listado, filtro por especialidad y alta reutilizando el flujo de usuarios) y **Farmacia** (catálogo de fármacos con alta + stock de lotes por hospital). **Auditoría** y **Configuración** quedan como placeholder (sin backend).

**Arquitectura:** Todo el código nuevo en el patrón en capas del server (`routes → controllers → services → repositories → db`) y del client (`routes → pages → hooks → services → lib`, componentes presentacionales con stories). La autorización sigue siendo por permiso: cada endpoint apila `authenticate → requireActor/requireSuperAdmin → requirePermiso(['...'])`, y cada botón/acción de UI se gatea con `useTienePermiso`. Las stories de los componentes nuevos son obligatorias (consigna del repo).

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Vitest + supertest · React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3, TanStack Query v5, React Router v8.

**Referencia de formato:** `docs/plans/009-rbac-permisos.md`.

**Nota de ejecución:** el usuario no pidió commits; dejar la implementación en el working tree para su review final. No ejecutar `git add` / `git commit`. Contexto heredado del plan 009: catálogo de 41 permisos (incluye `hospitales.crear`, `hospitales.editar`, `pacientes.gestionar`, `farmacos.gestionar`, `lotes.*`), `usuario_rol(id_hospital)` como alcance hospitalario del actor, y el alta de usuario que ya registra el subtipo profesional (`matriculas[rol]`).

---

## El punto de partida

| Pieza | Estado actual |
| --- | --- |
| Vista Hospitales | `SectionPlaceholder`; `GET /hospitales` devuelve solo `{id, nombre}`; existen `hospitales.crear` / `hospitales.editar` sin usar; config con `minutos_tolerancia` nullable (Bloque 9 del plan 009) |
| Vista Pacientes | `SectionPlaceholder`; **no hay endpoints** (solo `paciente.repository` interno, usado por auth/usuario) |
| Vista Profesionales | `SectionPlaceholder`; backend completo (`GET /profesionales`, alta por subtipo, `/especialidades` GET/POST) |
| Vista Farmacia | `SectionPlaceholder`; backend completo (`/farmacos` buscar/obtener/crear, `/lotes` listar/crear/estados/retiros); faltan catálogos `GET /principios-activos` y `GET /excipientes` |
| Auditoría / Configuración | Quedan como placeholder (sin backend de auditoría) |
| Datos demo | 5 hospitales, 4 fármacos, 4 principios activos, 3 excipientes, 6 consultorios, 9 usuarios (3 con subtipo profesional), **1 solo paciente** |

## Decisiones de alcance

1. **`pacientes` sin alcance por hospital**: el catálogo no tiene `pacientes.ver_todos` (verificado en la matriz), así que el listado es global — la ficha del paciente es un registro médico, no está atada a un hospital. Documentado como regla del service.
2. **Alta de profesional = alta de usuario**: `POST /usuarios` ya crea persona + usuario + rol + subtipo con matrícula en una transacción. El botón de alta en Profesionales se gatea con `usuarios.crear` (+ `profesionales.gestionar` para especialidades). Desviación: la operación real la define el endpoint existente.
3. **Tolerancia 0 por default**: sin migración. En lectura, `minutos_tolerancia NULL` se coalece a `0` (listado de hospitales y `GET /hospitales/:id/configuracion`); el alta fija `0`. Ajusta la semántica del Bloque 9 del plan 009 ("sin configurar" pasa a leerse como 0): toca `ToleranciaForm` (pierde el estado "sin configurar"), su story y los tests de `hospital-service` que asumen `null`.
4. **Farmacia con Stock (lotes)**: segunda pestaña gateada con `lotes.ver`, usando `HospitalScopeSelect` (los lotes son por hospital). La alta de fármacos necesita los catálogos nuevos de principios activos y excipientes.
5. **Sin commits** (consigna). Todo queda en el working tree.

---

## Bloques

### Bloque 1 — Server: hospitales (listado completo + alta + edición) ✅
- [x] `HospitalBasico` → `id, nombre, cuit, telefono, email, direccion, ciudad, provincia, minutosTolerancia` (coalesce 0). `listarActivos` ampliado; `crear` (insert con `minutos_tolerancia = 0`); `actualizar` (respeta soft delete → 404 `HOSPITAL_NO_ENCONTRADO`).
- [x] Service: 409 `HOSPITAL_DUPLICADO` por nombre y por CUIT (constraints UNIQUE a nivel DB).
- [x] Schemas zod: `crearHospitalBodySchema` (nombre/cuit requeridos; resto opcional; `minutosTolerancia` 0–300 default 0), `actualizarHospitalBodySchema` (parcial).
- [x] Rutas: `POST /hospitales` → `authenticate → requireSuperAdmin → requirePermiso(['hospitales.crear'])`; `PATCH /hospitales/:id` → `authenticate → requireSuperAdmin → requirePermiso(['hospitales.editar'])`; `GET /hospitales` sigue con `hospitales.ver`.
- [x] `obtenerConfiguracion` devuelve `minutosTolerancia: number` (NULL→0).
- [x] Tests: `hospital-routes` (alta, edición, 403 por permiso, 404, 409) y `hospital-service` (crear/actualizar/listado).
- **Gate:** `npm test` + typecheck + lint + prettier ✅

### Bloque 2 — Server: módulo `paciente` (nuevo) ✅
- [x] Capas completas `routes → controller → service → repository` (sin Express en service/repo).
- [x] `GET /pacientes` (paginado, filtros opcionales: búsqueda por apellido/nombre/documento, obra social) → `pacientes.ver`.
- [x] `GET /pacientes/:idPersona` (ficha: datos persona + obra social + fechas) → `pacientes.ver`.
- [x] `POST /pacientes` (persona + paciente en una tx; valida documento único → 409) → `pacientes.gestionar`.
- **Gate:** `npm test -- paciente` + typecheck + lint (tests `paciente-routes` / `paciente-service`) ✅

### Bloque 3 — Server: catálogos para el alta de fármacos ✅
- [x] `GET /principios-activos` y `GET /excipientes` (id + nombre, activos, ordenados) → `farmacos.ver`. Repository ya tiene las tablas; solo exponer.
- **Gate:** `npm test -- farmaco` + typecheck ✅

### Bloque 4 — Client: vista Hospitales ✅
- [x] `pages/dashboard/Hospitales.tsx` + `components/hospitales/HospitalesTable.tsx` (nombre, CUIT, ciudad, teléfono, chip de tolerancia) + `HospitalFormModal.tsx` (alta/edición, errores inline).
- [x] `services/hospital.service.ts` extendido (listar completo, crear, actualizar), `hooks/useHospitalesMutations.ts` (mutaciones con invalidación `['hospitales']`; la query se reutiliza de `useUsuarios`).
- [x] Botones gateados: "Nuevo hospital" → `hospitales.crear`; editar → `hospitales.editar`.
- **Gate:** build + lint + prettier + `build-storybook` con stories de `HospitalesTable` y `HospitalFormModal` ✅

### Bloque 5 — Client: vista Pacientes ✅
- [x] `Pacientes.tsx` + `PacientesTable.tsx` (apellido, nombre, documento, obra social, teléfono) + búsqueda + `PacienteFormModal.tsx` (datos persona + obra social) gateado `pacientes.gestionar` + `PacienteFichaModal`.
- [x] `types/paciente.ts`, `services/paciente.service.ts`, `hooks/usePacientes.ts`.
- **Gate:** build + lint + prettier + stories (`PacientesTable` + `PacienteFormModal` + `PacienteFichaModal`) ✅

### Bloque 6 — Client: vista Profesionales ✅
- [x] `Profesionales.tsx` + `ProfesionalesTable.tsx` (apellido, nombre, chip de tipo, chips de especialidades) + filtro por especialidad (`GET /especialidades`) + paginación.
- [x] Alta reutilizando `UsuarioFormModal` (gate `usuarios.crear`, scope por `hospitalId` en la URL); botón "Especialidades" por fila (solo médicos, gate `profesionales.gestionar`) vía `POST /profesionales/:idPersona/especialidades`.
- [x] `types/profesional.ts`, `services/profesional.service.ts`, `hooks/useProfesionales.ts`.
- **Gate:** build + lint + prettier + stories ✅

### Bloque 7 — Client: vista Farmacia (Catálogo + Stock) ✅
- [x] **Pestaña Catálogo** (gate `farmacos.ver`): buscador + `FarmacosTable` + `FarmacoFichaModal` (`GET /farmacos/:id` con PA, excipientes y contraindicaciones) + `FarmacoFormModal` (alta gate `farmacos.gestionar`) con pickers de PA/excipientes (catálogos del Bloque 3) y contraindicaciones.
- [x] **Pestaña Stock** (gate `lotes.ver`): `HospitalScopeSelect` + `LotesTable` (`GET /lotes?hospitalId=`) + `LoteFormModal` (alta `POST /lotes`) + acciones por estado (`lotes.recibir` al alta / `lotes.dar_de_baja` / `lotes.despachar` con `RetiroModal`).
- [x] `types/lote.ts`, `services/lote.service.ts`, `hooks/useFarmacos.ts` + `useLotes.ts`.
- **Gate:** build + lint + prettier + stories ✅

### Bloque 8 — Wiring de rutas ✅
- [x] `AppRoutes.tsx`: reemplazar los 4 `SectionPlaceholder` por las páginas nuevas (mismos `RequirePermiso`). Auditoría y Configuración siguen como placeholder.
- **Gate:** build + lint ✅

### Bloque 9 — Seed de pacientes demo + Verificación final
- [x] `seeds/pacientes.ts` nuevo: ~4 pacientes (persona + paciente, sin usuario), idempotente por documento, integrado a `seed.ts`.
- [x] Gates completos: server test/typecheck/lint/prettier; client typecheck/lint/build/prettier/build-storybook; `db:seed` ×2; smoke por API (alta → 201, edición → 200, pacientes, catálogos, fármaco y lote; 403 por permiso faltante).

---

## Desviaciones previstas (documentar al implementar)

1. Profesionales: alta de profesional usa `POST /usuarios` (gate `usuarios.crear`) en lugar de un endpoint "de profesionales" nuevo.
2. Pacientes: listado global (sin `pacientes.ver_todos` en el catálogo).
3. Tolerancia: `NULL` se lee como `0` (sin migración); documentar la desviación del plan 009 Bloque 9.