# Gestión de hospitales: CUIT, logo institucional, baja lógica y recetas imprimibles

> **For agentic workers:** Pasos con checkbox. Ejecutar en orden; detenerse ante cualquier falla y reportarla.

**Goal:** Pulir el módulo **Gestión de Hospitales** del plan 010: **CUIT** normalizado (11 dígitos en BD, máscara `XX-XXXXXXXX-X` en UI, validación de dígito verificador módulo 11), **logo institucional** (archivo `{cuit}.png`, servicio estático, thumbnail en la tabla, encabezado del dashboard junto al rol, y encabezado de la receta médica imprimible), **baja lógica** de hospitales con permiso nuevo `hospitales.baja`, y una **vista imprimible de recetas** (hoy inexistente en el client) con el logo en su encabezado. Los seeds de hospitales pasan a CUIT limpios y válidos; se eliminan de la BD dev los "Hospital Smoke *" creados por pruebas del plan 010.

**Arquitectura:** Mismo patrón en capas del repo. Server: `routes → controllers → services → repositories → db`, con `lib/cuit.ts` sin Express. Client: `routes → pages → context / hooks → services → lib`, componentes presentacionales con stories. Autorización por permiso (`authenticate → requireActor/requireSuperAdmin → requirePermiso([...])`); cada botón/acción gateda con `useTienePermiso`. Stories obligatorias para componentes UI nuevos o alterados.

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Multer, Vitest + supertest · React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3, TanStack Query v5, React Router v8.

**Referencia de formato:** `docs/plans/010-vistas-dashboard.md`.

**Nota de ejecución:** sin commits (working tree). No ejecutar `git add` / `git commit`.

---

## Bloque 1 — CUIT normalizado con dígito verificador

- [x] `server/src/lib/cuit.ts` nuevo (sin Express): `normalizarCuit` (limpia no-dígitos, 11 dígitos), `cuitValido` (módulo 11: pesos `[5,4,3,2,7,6,5,4,3,2]`, `verificador = 11 - suma % 11`, `0` si resto 0, inválido si resto 1).
- [x] `hospital.schemas.ts`: en `crearHospitalBodySchema` y `actualizarHospitalBodySchema`, `cuit` valida y **transforma**: acepta `30-64123789-4` o `30641237894`, persiste 11 dígitos limpios, rechaza con `400` claro si el dígito verificador no corresponde.
- [x] `seed-data.ts` (`HOSPITALES_SEED`): CUIT válidos regenerados (se mantienen los nombres realistas/institucionales): `30641237899`, `30685412965`, `30703315476`, `30659874128`, `30674128955` (11 dígitos, sin guiones).
- [x] `tests/seed-data.test.ts`: HOSPITALES_SEED usa CUIT de 11 dígitos, sin guiones, con dígito verificador válido y únicos (reemplaza el regex `^\d{2}-\d{8}-\d$`).
- [x] Tests de schema: normaliza con guión, normaliza sin guión, rechaza check digit malo, rechaza longitud distinta de 11.
- [x] Client: `client/src/lib/cuit.ts` nuevo: `formatearCuit` (`XX-XXXXXXXX-X`), `normalizarCuit`, `cuitValido`.
- [x] `HospitalFormModal`: input CUIT con máscara al escribir (solo dígitos, formato `XX-XXXXXXXX-X`, máx 11 dígitos); en edición muestra el CUIT formateado; envía el CUIT normalizado.
- [x] `HospitalesTable`: columna CUIT renderiza `formatearCuit(hospital.cuit)`.
- [x] `stories/fixtures/hospitales.ts` con CUIT limpios y válidos; `types/hospital.ts` documenta que `cuit` viaja limpio.
- **Gate:** server test/typecheck/lint/prettier; client typecheck/lint/build/prettier/build-storybook.

> Desviación: `seedHospitales` pasa de `onConflictDoNothing` a `onConflictDoUpdate` por `nombre` (sin tocar `minutos_tolerancia` ni `fecha_baja`): en una BD ya sembrada cura los CUIT viejos con guiones al correr `db:seed`.

## Bloque 2 — Baja lógica con permiso nuevo `hospitales.baja`

- [x] Catalogo de permisos: `hospitales.baja` agregado a `seeds/permisos.ts`; SUPER_ADMIN lo recibe automático (el catálogo es autoritativo: `SUPER_ADMIN` mapea todos los permisos). **Desviación:** no se usa migración `0011_*` — el repo maneja permisos por seed (`PERMISOS_SEED` + `purgarPermisosHuerfanos`), no por migraciones.
- [x] `seeds/permisos.ts`: agregar `hospitales.baja` al catálogo (mismo `onConflictDoNothing`).
- [x] `hospital.repository.ts`: `marcarBaja(id)` → `update(hospital).set({ fechaBaja: new Date(), fechaActualizacion: new Date() }).where(and(eq(id), isNull(fechaBaja))).returning({ id })`.
- [x] `hospital.service.ts`: `darDeBaja(id)` → 404 si `marcarBaja` no afecta filas (`HOSPITAL_NO_ENCONTRADO`, mismo mensaje de siempre).
- [x] `hospital.routes.ts` + controller: `DELETE /hospitales/:id` → `authenticate` → `validateParams` → `requireSuperAdmin` → `requirePermiso(['hospitales.baja'])` → 204.
- [x] Tests service + routes: baja → 204; repetida → 404; inexistente → 404; sin permiso → 403.
- [x] Client: `useHospitalesMutations` agrega `baja(id)` (DELETE + invalidate `['hospitales']` + toast).
- [x] `HospitalesTable`: botón "Dar de baja" (danger) gated con prop `puedeBajar`; story actualizada.
- [x] `Hospitales.tsx`: modal de confirmación de baja (aviso: turnos/recetas/usuarios asociados se conservan), cierre solo en `onSuccess`.
- **Gate:** server test/typecheck/lint/prettier; client typecheck/lint/build/prettier/build-storybook.

## Bloque 3 — Logo institucional `{id}.png`

> **Actualizado por `docs/plans/019-logos-opacos.md`:** el logo ya no se llama
> `{id}.png` ni se publica con el id del hospital. Ahora vive en
> `UPLOADS_DIR/<token>/hospital-logo.png` y la API devuelve `/logos/<token>/hospital-logo.png`.
> Los logos existentes se migran con `npm run db:migrar-logos`.

- [x] Server: dep `multer` (+ `@types/multer` dev). `env.ts`: `UPLOADS_DIR` (default `./uploads/logos`). **Desviación:** el archivo de configuración es `server/src/env.ts` (no `config/env.ts`).
- [x] `app.ts`: `express.static` en `/logos` con `maxAge: 0` + validadores (ETag/Last-Modified) para que al reemplazar un logo el browser revalide y baje la versión nueva.
- [x] Middleware `upload.ts` (multer memory, campo `logo`, solo `image/png`, ≤ 2 MB → 400/413 con `AppError`); rutas `POST/DELETE /hospitales/:id/logo` con `requireActorHospital` (reusa `hospitalRequireConfiguracion`) + `requirePermiso(['hospitales.configurar'])`.
- [x] `hospital.service.ts` + repository: escribe/elimina `{id}.png` en `UPLOADS_DIR` (valida firma mágica PNG); 404 si el hospital no existe o está de baja. El nombre no depende del CUIT: editarlo no re-nombra ni borra nada (ver desviación 15).
- [x] `GET /hospitales`: fila agrega `logoUrl: '/logos/{id}.png'`. `auth.service.getSession`: `listarPorIds` devuelve `id` y `nombre`; `SessionHospital` no lleva `cuit` (el logo se resuelve por id).
- [x] docker-compose: env `UPLOADS_DIR=/data/logos` + volumen `logos_data`; `.gitignore`/`.dockerignore` con `uploads/`.
- [x] Tests: subida → 204 + archivo `{id}.png` persiste; delete → 204; no-PNG → 400; >2MB → 413; sin permiso → 403. **Desviación:** el estático `/logos/{id}.png` se valida en el smoke real (Bloque 6), no en supertest.
- [x] Client `lib/http.ts`: no setear `Content-Type` cuando el body es `FormData`.
- [x] `components/hospitales/HospitalLogo.tsx` (img + `onError` → iniciales u ocultar; tamaños sm/md/lg) + story.
- [x] `VistaSelector`: logo del hospital de la vista activa junto a la etiqueta (`Vista.idHospital`; el CUIT ya no se deriva de la sesión).
- [x] `HospitalesTable`: columna thumbnail con `HospitalLogo` (sm).
- [x] `HospitalFormModal`: sección "Logo institucional" (preview, subir/reemplazar, quitar) con props `puedeEditarLogo`/`onSubirLogo`/`onQuitarLogo`; mutaciones `subirLogo(id, file)` / `quitarLogo(id)` + invalidate.
- **Gate:** server test/typecheck/lint/prettier; client typecheck/lint/build/prettier/build-storybook.

> Desviación: el client pide el logo por `/api/logos/{id}.png` (`urlLogo` en `lib/logo.ts`) porque el reverse proxy (Vite/nginx) solo reenvía `/api`. El server lo sirve en `/logos/{id}.png`.

## Bloque 4 — Vista imprimible de receta (con logo en el encabezado)

- [x] Server: `GET /recetas/:id` (authenticate → validateParams → requireActor → `recetas.ver`) → `controller.obtenerRecetaDetalle`. **Desviación:** en lugar de `requireHospital` (exige `hospitalId` en query/body y la URL no lo lleva) se crea `loteRequireReceta` (mismo `requireActor` sin `hospitalId`, con FARMACEUTA y AUDITOR) y el service acota hospital + fila.
- [x] `lote.repository.ts`: `obtenerRecetaDetalle(id)` con joins: receta + estado vigente + paciente (persona, obra social) + médico (persona, matrícula) + fármaco + hospital (id, nombre, cuit, dirección, ciudad, provincia) — el `id` alimenta el logo del encabezado imprimible.
- [x] `lote.service.ts`: escala por `exigirHospital` (como `registrarEstadoReceta`); 404 si no existe; alcance de fila: `recetas.ver_todos` ve cualquiera del hospital, con solo `recetas.ver` solo la propia (403 `RECETA_NO_PERMITIDA`).
- [x] Tests: detalle 200 con shape completo; 404; receta de otro hospital → fuera de alcance; sin `ver_todos` receta ajena → 403; ruta: 200/404/400 uuid/401/403 sin permiso.
- [x] Client `types/receta.ts` (RecetaListado, RecetaDetalle, RecetaEstado) + `services/receta.service.ts` + `hooks/useRecetas.ts` (`useRecetas`, `useRecetaDetalle`). **Desviación:** el listado `GET /recetas` se enriquece con `pacienteNombre`, `pacienteApellido`, `farmacoNombre` y `fechaAlta` (joins) para que la tabla muestre paciente/fármaco/fecha.
- [x] `dashboard-nav.ts`: item "Recetas" en Operación (roles staff con `recetas.ver`: FARMACEUTA y AUDITOR + SUPER_ADMIN); `AppRoutes.tsx` rutas protegidas `recetas` y `recetas/:id`.
- [x] `pages/dashboard/Recetas.tsx`: scope de hospital + tabla (paciente, fármaco, fecha, estado chip, acción "Imprimir") → `components/recetas/RecetasTable.tsx` + story.
- [x] Vista imprimible `/dashboard/recetas/:id`: encabezado con `HospitalLogo` (lg) + hospital (nombre, CUIT formateado, dirección, teléfono), paciente, médico, fármaco + indicaciones, estado; nav/header `print:hidden` y main `print:p-0` (variantes `print:` de Tailwind en el layout); botón imprimir (`window.print()`); story.
- **Gate:** server test/typecheck/lint/prettier; client typecheck/lint/build/prettier/build-storybook.

## Bloque 5 — Limpieza de BD dev y verificación de seeds

- [x] `DELETE FROM hospital WHERE nombre ILIKE '%Smoke%';` (4 filas verificadas con 0 dependencias: lotes, recetas, consultorios, estudios, turnos, usuario_rol, usuario_permiso). **Desviación:** además se borra físicamente "Hospital Manuelita" (creado por un smoke del Bloque 3, 0 dependencias, no está en los seeds): la BD dev queda con los 5 hospitales canónicos.
- [x] `npm run db:seed` ×2 (idempotencia: segunda corrida reporta 5 insertados / 5 en base, sin duplicar usuarios ni pacientes).
- **Gate:** server test/typecheck/lint/prettier.

## Bloque 6 — Verificación final

- [x] Smoke API completo (17 checks verdes): sign-in ×4 (admins, recepcionista, médico); alta hospital CUIT válido `30123456781` → 201 y persiste 11 dígitos; CUIT con check digit malo → 400; `GET /hospitales` trae `logoUrl: '/logos/30123456781.png'`; subir logo (multipart png) → 204 + `GET /logos/30123456781.png` → 200 `image/png`; `DELETE` logo → 204 y luego 404; `DELETE /hospitales/:id` → 204, el listado ya no lo trae, repetida → 404; recepcionista baja → 403; HOSPITAL_ADMIN de otro hospital sube logo → 403; `POST /recetas` como médico → 201 y `GET /recetas/:id` → 200 con detalle completo (paciente, fármaco, hospital CUIT, matrícula del médico). El hospital smoke se borra físicamente al final: BD dev queda con los 5 hospitales canónicos y 1 receta (fixture creada vía API, útil para ver la vista imprimible en dev).
- [x] Gates completos server (736 tests, typecheck, lint, prettier) + client (typecheck/lint/build/prettier/build-storybook, sin cambios desde el Bloque 4).
- [x] `docker compose up --build -d` desde la raíz (volumen `logos_data`): stack healthy (server pong, client 200, db healthy).
- [x] Documentar desviaciones (13-14) y bugs encontrados en el smoke.

---

## Desviaciones previstas (documentar al implementar)

1. El CUIT de los 5 hospitales seed era inválido según módulo 11 → se regenera el dígito verificador manteniendo el nombre.
2. Los "Hospital Smoke Edit *" de la BD dev se eliminan con borrado físico: verificadas 0 dependencias (lotes, recetas, usuario_rol, consultorios).
3. La emisión de recetas (`POST /recetas`) queda fuera de scope: solo lectura e impresión.
4. `GET /recetas/:id` (detalle para imprimir) no existía; se crea.
5. El logo no se persiste en BD: presencia = existencia de `{cuit}.png` en `UPLOADS_DIR`; el client decide el fallback por vista.
6. La gestión del logo queda bajo `hospitales.configurar` con alcance `requireActorHospital` (SUPER_ADMIN global + HOSPITAL_ADMIN en su hospital), no bajo `hospitales.editar`.
7. `client/src/lib/http.ts` se ajusta para no fijar `Content-Type` cuando el body es `FormData`.
8. `GET /recetas/:id` no lleva `hospitalId` en la URL; `loteRequireHospital` exige uno en query/body, así que se crea `loteRequireReceta` (mismo `requireActor` sin `hospitalId`, misma familia de roles + FARMACEUTA y AUDITOR) y el service acota el alcance (hospital + fila).
9. El detalle agrega alcance de fila igual que el listado: `recetas.ver_todos` ve cualquiera del hospital; con solo `recetas.ver` la receta debe ser del propio paciente (403 `RECETA_NO_PERMITIDA`).
10. El listado `GET /recetas` se enriquece con `pacienteNombre`/`pacienteApellido`/`farmacoNombre`/`fechaAlta` (joins) para que la tabla muestre paciente/fármaco/fecha.
11. `@media print` se implementa con variantes `print:` de Tailwind en el layout (`print:hidden` en nav/header, `print:p-0` en el main), no con un CSS aparte.
12. "Hospital Manuelita" (remanente de un smoke del Bloque 3, fuera de los seeds) se borra físicamente en el Bloque 5 junto con los "Hospital Smoke Edit *": 0 dependencias verificadas; la BD dev queda con los 5 hospitales canónicos.
13. **Bug pre-existente encontrado en el smoke:** `POST /recetas` devolvía 403 para todos. `crearRecetaBodySchema` declaraba el hospital como `idHospital`, pero `loteRequireHospital` lee `hospitalId` del body (igual que lotes, estados y retiros) → `hospitalSolicitado` quedaba `undefined` y el middleware respondía `forbidden()`. Los tests de rutas no lo detectaban porque usan un stub `enHospital()` que no pasa por el `requireHospital` real. Fix: el campo del schema pasa a `hospitalId` (fixtures de tests actualizados); el service ya derivaba el hospital del actor (`hospitalDelActor`), no del body.
14. **EACCES sobre `/data/logos` en el contenedor:** el volumen nombrado `logos_data` nacía con dueño `root` y el server corre con `USER node` → la subida de logo fallaba con 500. Fix en `server/Dockerfile`: `RUN mkdir -p /data/logos && chown node:node /data/logos` (al crearse el volumen hereda el dueño de la imagen).
15. **Post-implementación: el logo pasa de `{cuit}.png` a `{idHospital}.png`.** El archivo queda ligado a la identidad inmutable del hospital (uuid): no hay que renombrar/borrar el logo si cambia el CUIT, el CUIT deja de exponerse en la URL estática y `Vista`/`SessionHospital` dejan de transportarlo (`Vista.hospitalCuit` y `SessionHospital.cuit` se eliminan; el logo se resuelve con `idHospital`). Alcance: server — `HospitalNombre` sin `cuit`, `logoUrl` con `id`, `rutaLogo(id)`, `obtenerActivoConCuit` → `existeActivo(id)`, detalle de receta con `hospital.id`; client — `urlLogo(idHospital)`, prop `idHospital` en `HospitalLogo` y sus consumidores, `RecetaImprimible` usa `detalle.hospital.id`; tests y stories actualizados. La línea del smoke del Bloque 6 quedó registrada con el naming anterior (`30123456781.png`).
16. **Petición nueva: filtro en el listado y alta lógica (reactivación) de hospitales.** `GET /hospitales` gana `q` (nombre o CUIT, parcial sin distinguir mayúsculas) y `estado` (`activos` default / `baja` / `todos`); el repository pasa de `listarActivos()` a `listar({ q, estado })` con `WHERE` dinámico (`isNull`/`isNotNull` + `ilike` escapado) y la fila expone `fechaBaja` (el client muestra chip "Dado de baja" con la fecha). Nueva operación `POST /hospitales/:id/reactivar` (alta lógica, `fecha_baja = null`) bajo el mismo permiso `hospitales.baja`, espejando el patrón de `usuarios.reactivar` / `usuarios.dar_de_baja`: 409 si ya está activo, 404 si no existe. Client: barra de filtros en `/dashboard/hospitales` (SearchField + Select de estado, filtros en la URL con `useSearchParams` como Pacientes; la query de `useHospitales` lleva `[{ q, estado }]` y las mutations invalidan por prefijo `['hospitales']`), columna Estado y acción "Reactivar" en la tabla (solo en filas de baja), modal de confirmación, stories con fixtures de baja. Seed: descripción de `hospitales.baja` pasa a "Dar de baja y reactivar…". Gates: server 747 tests confirmándose como suficientes; smoke 011c verde (13 checks); BD dev queda con los 5 canónicos activos (se restaura "Hospital Bouquet Roldán", que había quedado dado de baja en un cierre previo).
