# Turnos (programación, consultorios y bajas), recepción, estudios, usuarios/pacientes y onboarding

> **For agentic workers:** Pasos con checkbox. Ejecutar en orden; detenerse ante cualquier falla y reportarla.

**Goal:** Completar los dos perfiles operativos del hospital, reutilizando lo ya implementado:

1. **HOSPITAL_ADMIN** — carga y programación de turnos por médico y especialidad (requiere médico habilitado en la especialidad), franja horaria + cantidad de turnos + consultorio masivo editable día por día, validaciones temporales estrictas (no pasado, sin solapamiento ni sobreturnos en el consultorio), calendario con baja múltiple de turnos habilitados, verificación de estudios (aprobar/rechazar → materializa la condición del paciente), y gestión de usuarios (sin pacientes) y de pacientes del hospital.
2. **RECEPCIONISTA** — recepción con tolerancia configurable, búsqueda por DNI, cambio de estado, histórico de visitas, asignación manual de turnos (paciente registrado o alta previa de persona sin usuario), comprobante de turno.
3. **PACIENTE** — reimplementación mínima: solicitar turno, pestaña "Turnos solicitados" y comprobante.
4. **Onboarding** — una persona preexistente sin usuario (creada por recepción) que se registra se asocia por DNI; si ya tiene usuario activo, se mantiene la validación de duplicados.

**Arquitectura:** Mismo patrón en capas. Server: `routes → controllers → services → repositories → db`, autorización por vista activa (`X-Rol-Activo`) en `middleware/authorize.ts`. Client: `routes → pages → context / hooks → services → lib`, componentes presentacionales con stories.

**Decisiones cerradas (D1–D20):**

- **D1:** el consultorio se guarda en `turno.id_consultorio`; se quita `estado_turno.id_consultorio`.
- **D2:** la condición médica del paciente se materializa al **aprobar** el estudio (los vínculos `estudio_condicion` existen desde el alta, pero el motor sólo cuenta los de estudios `aceptado`).
- **D3:** "pacientes del hospital" se deriva de los **turnos** del hospital; los estudios se acceden por **permiso de lectura del paciente**, sin acotar por hospital de origen.
- **D4:** portal PACIENTE = solicitar turno + "Turnos solicitados" + comprobante.
- **D5:** el historial clínico exige **permiso Y estado de turno** (`historial.ver` + turno del paciente `en_espera`/`en_atencion`/`atendido`).
- **D6:** zona horaria **GMT-3** (`America/Argentina/Buenos_Aires`, sin DST).
- **D7a:** la baja múltiple admite sólo turnos `disponible` y `solicitado`.
- **D7b:** dar de baja un turno `solicitado` inserta el estado `cancelado` (con autor) y además setea `turno.fecha_baja`.
- **D8:** comprobante con el patrón de la receta (`window.print()`); el PDF se obtiene con "Guardar como PDF" del navegador.
- **D9:** el alta de usuario detecta el DNI antes de insertar: usuario activo → `409 DOCUMENTO_DUPLICADO`; usuario dado de baja → `409 USUARIO_INACTIVO_DETECTADO` (con `idUsuario`); persona sin usuario → `409 PERSONA_SIN_USUARIO` (con `idPersona`) salvo que el body envíe `reutilizarPersona: true`, que vincula la cuenta a esa persona.
- **D10:** onboarding por DNI: una persona **sin usuario** se vincula a la cuenta nueva y se actualiza su ficha (el documento no cambia). La fecha de nacimiento de la ficha verifica la identidad y habilita el prefill completo; si la ficha no la tiene, se permite completarla. Si ya existe un usuario (activo o inactivo) se mantiene `DOCUMENT_ALREADY_REGISTERED`.
- **D11:** el `PACIENTE` **global** (sin asignación de hospital) opera sobre todos los hospitales activos. Un `PACIENTE` con rol acotado a un hospital sigue viendo sólo ese hospital.
- **D12:** "Solicitar turno" = turnos `disponible` de hospitales activos, sin filtro de propietario (un turno libre no tiene paciente). "Mis turnos" = sólo las filas donde el actor es el paciente del estado vigente, también en todos los hospitales.
- **D13:** las filas de `GET /turnos` incluyen `idHospital` y `hospitalNombre`, y el detalle `GET /turnos/:id` incluye `hospitalNombre`. Así el portal reserva con el hospital de cada turno y arma el comprobante sin depender del catálogo de hospitales.
- **D14 (reemplazada por D18):** los filtros de especialidad y hospital del portal eran client-side sobre la primera página (máximo 100 filas), con el aviso "Mostrando los primeros N de M". Sin migración de base y sin permisos nuevos.
- **D15:** el nombre del fármaco en la vista de lotes sale del `JOIN` con `farmaco` en `GET /lotes` (`farmacoNombre`), no de un mapa acumulado en el cliente. El cliente ya no resuelve nombres por su cuenta.
- **D16:** el portal del paciente se parte en dos items de nav y dos rutas: "Solicitar turno" (`/dashboard/solicitar-turno`) y "Mis turnos" (`/dashboard/mis-turnos`), ambos con rol `PACIENTE` y permiso `turnos.solicitar`. Se eliminan los tabs de la página única.
- **D17:** el paciente puede cancelar su propia solicitud (`POST /turnos/:id/cancelar`, permiso `turnos.cancelar`). El service exige que el actor sea el paciente del estado vigente y que el estado sea `solicitado`. Bloquea turnos en el pasado. La cancelación inserta un estado `disponible` con `idPaciente: null` e `idUsuario` del paciente: el turno vuelve a ofrecerse y el `solicitado` previo queda en el historial. No se toca la máquina de estados de `/turnos/:id/estados` ni se agregan permisos.
- **D18:** los filtros del portal del paciente pasan a resolverse en el server (`fechaDesde`/`fechaHasta`, `idEspecialidad`, `hospitalId`, `estado`) y el listado se pagina de a **10** con `Pagination`. Cada página se agrupa por día. Las opciones de los selects salen de una consulta auxiliar acotada al alcance del actor y a la ventana de fechas, de hasta 100 filas; no se renderizan. Reemplaza a D14.
- **D19:** las tablas paginadas del dashboard usan `POR_PAGINA = 10` (fármacos, lotes, recetas, pacientes, profesionales y estudios).
- **D20:** "Solicitar turno" exige elegir **especialidad y hospital** antes de mostrar el calendario. El rango de fechas se reemplaza por un calendario mensual con selección de mes y año (sólo actuales o futuros), días pasados deshabilitados y un punto en los días con disponibilidad. Al hacer clic en un día se abre un modal con los turnos disponibles, paginados de a 10 y agrupados por profesional; el orden de los profesionales se baraja con una semilla nueva en cada clic (`agruparTurnosPorProfesional`). El selector de hospital muestra el logo del hospital elegido dentro del trigger (`HospitalLogo` tamaño `xs`). La disponibilidad del mes sale de `GET /turnos` con `porPagina=100`; el detalle del día se consulta aparte para paginar sin ese tope. Desde pantallas medianas (`md`) los filtros pasan a una columna izquierda de 16 rem y el calendario se acota a 42 rem. En pantallas grandes (`xl`) el calendario calcula su ancho a partir del alto disponible del viewport (`100dvh`), manteniendo las celdas cuadradas y sin superar el ancho de la columna; el ancho mínimo es de 28 rem para que el encabezado no se parta. Por debajo de `md` se mantiene la disposición vertical. Reemplaza el rango de fechas de D18 sólo en esta página; "Mis turnos" conserva sus filtros de fechas.

**Tech Stack:** Express 5, Drizzle ORM, PostgreSQL 17, Zod 4, Vitest + supertest · React 19, Vite 8, TypeScript, Tailwind v4, HeroUI v3, TanStack Query v5, React Router v8.

**Referencia de formato:** `docs/plans/013-farmacia-dispensacion.md`.

**Nota de ejecución:** sin commits (working tree). No ejecutar `git add` / `git commit`.

---

## Bloque 1 — Modelo + backend de programación de turnos (HOSPITAL_ADMIN)

- [x] `server/src/db/schema/turno.ts`: agregar `idConsultorio` (`uuid`, nullable, FK `consultorio.id` `onDelete: set null`) + índice `turno_hospital_consultorio_fecha_idx (id_hospital, id_consultorio, fecha)`.
- [x] `server/src/db/schema/estado_turno.ts`: quitar `idConsultorio`, su FK y el import de `consultorio`.
- [x] Migración `0011_*`: `ALTER TABLE turno ADD COLUMN id_consultorio`; backfill desde el último `estado_turno.id_consultorio`; `ALTER TABLE estado_turno DROP COLUMN id_consultorio`; crear el índice nuevo. Test en `tests/migrations.test.ts`.
- [x] `server/src/lib/fecha-hora.ts` (nuevo): `OFFSET_UTC_MINUTOS = -180`, `instanteGmt3(fecha, hora)`, `esPasado(fecha, hora, ahora?)`, `calcularFranjas(franja, cantidad)` (divide la franja en N slots, error si no es divisible).
- [x] `turno.repository.ts`: `CrearTurnoInput.idConsultorio`; `crear` inserta el consultorio en `turno` (el estado inicial ya no lo lleva) y devuelve `{ id, conflicto: 'medico' | 'consultorio' | null }`; `haySuperposicion` contempla médico **y** consultorio; `listar` por rango (`fechaDesde`/`fechaHasta`) + `idConsultorio`; `obtenerTurno` devuelve `idConsultorio`; `registrarEstado` sin consultorio; `EstadoTurnoActual`/`TurnoListado` ajustados.
- [x] `turno.repository.ts`: `medicoHabilitado(idPersona, idEspecialidad)`, `consultorioPerteneceA(idConsultorio, idHospital)`, `crearTanda(input)` (transacción, conflicto por slot → `{ creados, omitidos }`), `actualizarConsultorio(idTurno, idConsultorio)`, `darDeBaja({ ids, idUsuario, idHospital })`.
- [x] `turno.service.ts`: `crear` valida especialidad habilitada + no pasado + consultorio; `crearTanda` calcula slots y valida; `actualizarConsultorio`; `darDeBaja` (sólo `disponible`/`solicitado`, cancelando el `solicitado`); `registrarEstado` toma el consultorio del turno para `atendido`; `listar` por rango.
- [x] `turno.schemas.ts`: `crearTurnoBodySchema` con `idConsultorio`; `crearTandaBodySchema`; `listarTurnosQuerySchema` con `fecha`/`fechaDesde`/`fechaHasta`; `actualizarConsultorioBodySchema`; `bajaTurnosBodySchema`.
- [x] `turno.routes.ts` + `turno.controller.ts`: `POST /turnos/tandas` (`turnos.programar`), `PATCH /turnos/:id/consultorio` (`turnos.gestionar`), `POST /turnos/bajas` (`turnos.gestionar`), `GET /turnos/:id` (`turnos.ver`).
- [x] `usuario.service.ts`: quitar `idConsultorio` del insert de `estado_turno` en la baja de profesional.
- [x] Tests `turno-repository` / `turno-service` / `turno-routes` actualizados + casos nuevos (tanda, no pasado, no habilitado, solape por consultorio, baja múltiple).
- **Gate:** server `test` + `typecheck` + `lint` + `format` → verde. ✅ 884 tests; migración `0011` aplicada en la DB local.

## Bloque 2 — Client HOSPITAL_ADMIN: calendario, tanda y bajas

- [x] `client/src/types/turno.ts`, `client/src/services/turno.service.ts`, `client/src/hooks/useTurnos.ts` (rango, tanda, consultorio, bajas, consultorios).
- [x] Página `/dashboard/turnos`: calendario por rango, form de tanda (médico → especialidades habilitadas, días, franja, cantidad, select de consultorio masivo), edición de consultorio por día, selección múltiple + baja.
- [x] `lib/dashboard-nav.ts` + `routes/AppRoutes.tsx` + stories/fixtures.
- **Gate:** client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde. ✅

## Bloque 3 — Backend de recepción y turno manual

- [x] Tolerancia: `turno.service.registrarEstado` lee `hospital.minutosTolerancia` y rechaza `en_espera` fuera de tolerancia (GMT-3).
- [x] `GET /turnos` con filtro `numeroDocumento` (join paciente); `GET /turnos/:id`.
- [x] `GET /visitas?idPaciente=|idTurno=` (`atenciones.ver`).
- [x] Historial clínico gateado: `GET /pacientes/:idPersona/historial` (`historial.ver` **y** turno `en_espera`+ en el hospital activo).
- [x] `POST /turnos/manual` (`turnos.asignar`) y `POST /personas` (`pacientes.crear`, DNI + teléfono o email, sin usuario).
- [x] `POST /turnos/:id/solicitar` (`turnos.solicitar`, valida `idPaciente === actor.idPersona`).
- [x] Permisos nuevos `turnos.asignar` y `pacientes.crear` en `db/seeds/permisos.ts` + asignación a RECEPCIONISTA.
- [x] Tests de los endpoints y gates anteriores.
- **Gate:** server `test` + `typecheck` + `lint` + `format` → verde. ✅

## Bloque 4 — Client RECEPCIONISTA + PACIENTE + comprobante

- [x] Página `/dashboard/recepcion`: calendario de solicitados, búsqueda por DNI, recepcionar/atender, historial de visitas, asignación manual (registrado / alta de persona), comprobante.
- [x] Página `/dashboard/mis-turnos` (PACIENTE): solicitar turno, pestaña "Turnos solicitados".
- [x] Comprobante imprimible `/dashboard/turnos/:id/comprobante` (patrón `RecetaImprimible`).
- [x] Nav/rutas/stories/fixtures.
- **Gate:** client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde. ✅
- **Extra (resolución de nombres):** `GET /turnos` y `GET /turnos/:id` enriquecidos con `medicoNombre`/`medicoApellido`/`especialidadNombre`/`consultorioNumero` (+ identidad y tolerancia del paciente en el listado), para que RECEPCIONISTA y PACIENTE —sin `profesionales.ver`/`usuarios.ver`— resuelvan los nombres en el cliente. Gate server revalidado: `test` (933) + `typecheck` + `lint` + `format` → verde. ✅

## Bloque 5 — Estudios: rechazo, condiciones derivadas y UI

- [x] `estado_estudio_enum` suma `'rechazado'` (migración `0012_*`) y `TRANSICIONES` (`en_revision → aceptado | rechazado`).
- [x] `GET /pacientes/:idPersona/condiciones` (motor) cuenta sólo estudios `aceptado`; lectura de estudios permission-based (sin gate de hospital).
- [x] Adjunto de estudios por URL: `adjuntoUrl` ya aceptado por `POST /estudios` (sin multipart ni storage nuevo).
- [x] `GET /estudios` enriquecido con identidad del paciente (`pacienteNombre`/`pacienteApellido`/`pacienteNumeroDocumento`) + filtros `estado` y `numeroDocumento`.
- [x] Página `/dashboard/estudios`: listado con filtros, ver adjunto, aprobar/rechazar (iniciar revisión → aceptado/rechazado).
- [x] Tests + stories.
- **Gate:** server `test` (945) + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde. ✅

## Bloque 6 — Usuarios y pacientes

- [x] Alta de usuario con DNI inactivo → `409 USUARIO_INACTIVO_DETECTADO` con `details`; `PERSONA_SIN_USUARIO` si no tiene usuario.
- [x] `POST /usuarios/:id/reset-password` (temporal + `mustChangePassword`); edición con `sexo`/`fechaNacimiento` (DNI inmutable).
- [x] `PATCH /pacientes/:idPersona` (todo menos DNI) + `GET /pacientes?hospitalId=` derivado de turnos.
- [x] Client: página Pacientes con accesos a turnos/estudios + edición; Profesionales con aviso de inactivo + reset.
- [x] Tests + stories.
- **Gate:** server `test` + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde. ✅ 961 tests (server).

## Bloque 7 — Onboarding (auto-registro posterior)

- [x] `authService.signUp`: persona por DNI **sin usuario** → crea `usuario` ligado (+ asegura `paciente`); con usuario (activo o inactivo) → `DOCUMENT_ALREADY_REGISTERED`.
- [x] `POST /auth/availability`: distingue disponible / registrable / ya registrado (prefill mascarado o verificado por fecha de nacimiento).
- [x] `client/src/pages/auth/SignUp.tsx`: datos precargados editables.
- [x] Tests.
- **Gate:** server `test` + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde. ✅ 973 tests (server).

## Bloque 8 — Portal del paciente multi-hospital

- [x] `server/src/middleware/authorize.ts`: opción `hospitalIdOpcional` en `createRequireActor`. Sin hospital explícito el actor conserva el de la vista (puede ser `null` para un rol global); si la ruta trae hospital se sigue validando la asignación.
- [x] `turno.dependencies.ts`: `turnoRequireHospital` habilita `hospitalIdOpcional` (lecturas sin hospital). Las escrituras siguen exigiendo `hospitalId` en el body desde su schema.
- [x] `turno.schemas.ts`: `hospitalId` opcional en `listarTurnosQuerySchema` y `turnoQuerySchema`.
- [x] `turno.service.ts`: `listar` sin hospital agrega todos los hospitales sólo para `PACIENTE` o `SUPER_ADMIN` globales; el resto mantiene `403 HOSPITAL_SIN_ASIGNAR`. El `PACIENTE` que busca `estado=disponible` no se acota por propietario; cualquier otro estado sigue acotado a su persona. El detalle ya resolvía el alcance por fila.
- [x] `turno.repository.ts`: `idHospital` opcional; sin hospital filtra `EXISTS` sobre hospital activo (sirve también al `count`); agrega `idHospital`/`hospitalNombre` al listado y `hospitalNombre` al detalle.
- [x] Client: `types/turno.ts`, `services/turno.service.ts` y `hooks/useTurnos.ts` con `hospitalId` opcional; el listado consulta sin hospital para el `PACIENTE` global y el detalle ya no exige hospital.
- [x] `lib/turnos.ts`: `opcionesEspecialidades`, `opcionesHospitales` (acotadas a la especialidad elegida) y `agruparTurnosPorHospital`.
- [x] `MisTurnos.tsx`: se elimina el bloqueo por falta de hospital; filtros especialidad → hospital, listado de disponibles agrupado por hospital, reserva con el `idHospital` de cada turno, "Mis turnos" agrupado y comprobante con el hospital de la fila. Aviso "Mostrando los primeros N de M" cuando la página queda corta.
- [x] `TurnoComprobante.tsx`: usa `turno.hospitalNombre`/`turno.idHospital` del detalle y ya no depende del catálogo de hospitales para el paciente global.
- [x] Fixtures y tests: `server/tests/{turno-service,turno-routes,turno-repository,authorize-middleware}.test.ts` cubren el alcance global y los hospitales de cada fila; Storybook usa dos hospitales en `TURNOS_MOCK`.
- **Gate:** server `test` (979 tests) + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde. ✅

## Bloque 9 — Lotes con nombre de fármaco + portal del paciente en dos menús + cancelación

- [x] `server/src/modules/lote/lote.repository.ts`: `farmacoNombre` en `LoteListado` y en `columnasLote()`; `innerJoin(farmaco, eq(lote.idFarmaco, farmaco.id))` en `listar` y `buscarPorId`. `listarStock` sin cambios.
- [x] `server/tests/lote-service.test.ts` y `lote-repository.test.ts`: `farmacoNombre` en el factory `lote()` y verificación del campo en el listado.
- [x] Client: `types/lote.ts` con `farmacoNombre`; `LotesTable.tsx` renderiza el nombre y se quitan el prop `nombresFarmacos`, el helper `nombreFarmaco` y el `<p>` del id.
- [x] `Farmacia.tsx`: se eliminan `nombresConocidos`, `recordarFarmaco`, `nombresFarmacos` y sus dos usos. `fixtures/farmacia.ts` y `LotesTable.stories.tsx` actualizados (se quita la story `SinNombres`).
- [x] `lib/dashboard-nav.ts` + `routes/AppRoutes.tsx`: "Solicitar turno" (`/dashboard/solicitar-turno`, `CalendarPlus`) y "Mis turnos" (`/dashboard/mis-turnos`, `CalendarClock`), ambos `PACIENTE` y `turnos.solicitar`.
- [x] `pages/dashboard/SolicitarTurno.tsx` (nueva): disponibles de todos los hospitales, filtros especialidad → hospital, agrupación y reserva. `MisTurnos.tsx` queda sólo con "Mis turnos" + comprobante, sin tabs.
- [x] `turno.schemas.ts`: `cancelarSolicitudTurnoBodySchema` (`hospitalId`); `turno.service.ts`: `cancelarSolicitud` valida estado `solicitado`, pertenencia del paciente y no pasado, e inserta `disponible` con `idPaciente: null`; `turno.controller.ts` + `turno.routes.ts`: `POST /turnos/:id/cancelar` (`turnos.cancelar`).
- [x] Client: `CancelarSolicitudTurnoRequest`, `cancelarSolicitud`, `useCancelarTurnoSolicitud`; `MisTurnos.tsx` con botón "Cancelar" y modal de confirmación.
- [x] Tests de service y routes de la cancelación.
- **Gate:** server `test` (988 tests) + `typecheck` + `lint` + `format`; client `lint` + `typecheck` + `build` + `build-storybook` + `format` → verde. ✅

## Bloque 10 — Filtros y paginación del portal + tablas de a 10

- [x] `pages/dashboard/SolicitarTurno.tsx`: filtros server-side de rango de fechas, especialidad y hospital; `Pagination` de 10; agrupación por día; selects alimentados por una consulta auxiliar sin filtros (hasta 100 filas, sin renderizar). Se elimina el aviso "Mostrando los primeros N de M".
- [x] `pages/dashboard/MisTurnos.tsx`: filtros de rango de fechas, estado y especialidad; `Pagination` de 10; agrupación por día; al cancelar se ajusta la página si la última fila visible era la única.
- [x] `lib/turnos.ts`: `agruparTurnosPorFecha` reemplaza a `agruparTurnosPorHospital`.
- [x] `POR_PAGINA = 10` en `Farmacia` (fármacos y lotes), `Recetas`, `Pacientes`, `Profesionales` y `Estudios`.
- [x] Sin cambios de server: `GET /turnos` ya admite los filtros (`fechaDesde`, `fechaHasta`, `idEspecialidad`, `hospitalId`, `estado`) y `pagina`/`porPagina`.
- **Gate:** client `lint` (sólo warnings preexistentes de Storybook) + `typecheck` + `build` + `format` → verde. ✅

## Bloque 11 — Calendario mensual en "Solicitar turno"

- [x] `pages/dashboard/SolicitarTurno.tsx`: se reemplaza el rango de fechas por especialidad + hospital obligatorios, calendario mensual y modal del día. La consulta de opciones recorre tres años (hasta 100 filas) para no depender del mes visible.
- [x] `components/turnos/CalendarioMes.tsx` (nuevo): grilla de lunes a domingo con todos los días del mes, navegación por flechas y selects de mes/año (desde el mes actual), días pasados deshabilitados y punto indicador de disponibilidad.
- [x] `lib/turnos.ts`: `NOMBRES_MES`, `rangoMes` y `diasDelMes`.
- [x] Disponibilidad del mes con `GET /turnos` (`porPagina=100`); detalle del día con `porPagina=10` y `Pagination` dentro del modal. Al reservar se ajusta la página si la última fila visible era la única.
- [x] Story `CalendarioMes.stories.tsx` con y sin días disponibles.
- [x] Layout responsive: desde `md` los filtros quedan en una columna izquierda de `16rem` y el calendario se acota (`max-w-2xl`); en `xl` el ancho se calcula con `100dvh` y `filasDelMes` (mínimo `28rem`) para ocupar el alto disponible manteniendo las celdas cuadradas. El encabezado del calendario compacta el título y los selects en `xl`. Por debajo de `md` se conserva la disposición vertical.
- [x] `lib/turnos.ts`: `filasDelMes` centraliza la cantidad de filas semanales que necesita el calendario para calcular su alto/ancho.
- [x] Modal del día: turnos agrupados por profesional con orden pseudoaleatorio por semilla (`agruparTurnosPorProfesional`), y logo del hospital dentro del selector (`Select` con `startContent` + `HospitalLogo` tamaño `xs`).
- **Gate:** client `lint` (sólo warnings preexistentes de Storybook) + `typecheck` + `build` + `build-storybook` + `format` → verde. ✅

## Cierre

- [x] `docker compose up --build -d` healthy (db, server y client).
- [x] Smoke end-to-end: tanda, baja múltiple, recepción (con tolerancia), asignación manual, detalle del comprobante (`GET /turnos/:id` + Storybook), aceptar/rechazar estudio, alta de usuario inactivo y onboarding. ✅
- **Nota:** `npm run db:seed` sincronizó en la base local `turnos.asignar` y `pacientes.crear`, que faltaban en el catálogo de permisos.
