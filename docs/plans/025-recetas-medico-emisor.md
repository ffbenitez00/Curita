# Vista de recetas emitidas por el médico

> **For agentic workers:** pasos con checkbox. Ejecutar en orden; detenerse ante
> cualquier falla y reportarla. No hacer `git add` ni `git commit` salvo pedido
> explícito.

**Goal:** que `MEDICO` tenga una vista independiente con **solo las recetas que
él emitió**, en cualquier hospital, y pueda **editarlas mientras no se hayan
usado** en farmacia.

**Estado:** implementado.

**Architecture:** se replica el patrón del portal del paciente
(`GET /recetas/mias`, plan 020), pero el filtro lo pone el servidor sobre
`receta.id_persona` desde el actor (`actor.idPersona`). No hay migración: la
tabla `receta` ya guarda el prescriptor y `estado_receta` + `retiro` ya
registran el uso. La edición reutiliza el `PATCH /recetas/:id` existente, que
ya valida en servidor propiedad, estado `disponible` y cero retiros.

**Decisiones cerradas:**

- `GET /recetas/emitidas` con gate `recetas.ver` (que `MEDICO` ya tiene desde el
  plan 020; el seed incluso lo documenta para esta vista). Sin hospital por
  defecto: el médico ve sus recetas de todos los hospitales. `hospitalId` es un
  filtro opcional del query, nunca un ámbito de autorización.
- El estado, la búsqueda por paciente/DNI/fármaco, el orden y la paginación son
  idénticos a `GET /recetas`; el flag `puedeEditar` lo calcula `conAcciones`.
- La tabla es `RecetasTable` en modo `staff` (ya agrupa por paciente) con la
  prop nueva `mostrarHospital`, que renderiza un **Chip** "Emitida en
  <hospital>"debajo de cada receta. El botón **Editar** solo aparece si
  `puedeEditar` (propia + disponible + sin retiros), y el servidor vuelve a
  verificarlo en el `PATCH`.
- Edición cross-hospital: el dueño puede corregir sus recetas aunque la vista
  activa sea otro hospital. El middleware sigue validando el `hospitalId` del
  body contra la vista activa, y el service exige un hospital activo, pero ya
  no compara ese hospital con el emisor (`exigirHospital` se reemplaza por
  `hospitalDelActor` en `actualizarReceta`). El hospital emisor de la receta no
  se modifica.
- No se agrega "dar de baja" ni edición de paciente/médico: el schema de
  actualización sigue omitiéndolos.

---

## Server

- [x] `lote.schemas.ts`: `listarMisEmisionesQuerySchema` derivado de
      `listarRecetasQuerySchema.omit({ idFarmaco, idPaciente, paginarPorPaciente })`
      (mantiene `hospitalId` opcional, `q`, `estado`, `soloVigentes`, `orden`,
      `direccion` y paginación).
- [x] `lote.service.ts`: `listarMisEmisiones(actor, input)` exige
      `actor.idPersona` (403 `MEDICO_SIN_FICHA`), fuerza `idPersona` del actor en el
      repositorio y no pasa `idHospital` salvo que venga en el query.
- [x] `lote.service.ts`: `actualizarReceta` usa `hospitalDelActor` en lugar de
      `exigirHospital`, para permitir editar recetas propias de otro hospital.
- [x] `lote.controller.ts`: handler `listarMisEmisiones`.
- [x] `lote.routes.ts`: `GET /recetas/emitidas` antes de `/recetas/:id`, con
      `authenticate` → `validateQuery` → `requireReceta` → `requirePermiso(['recetas.ver'])`.
- [x] Sin cambios en permisos sembrados ni migraciones.

## Client

- [x] `types/receta.ts`: `ListarMisEmisionesQuery`.
- [x] `services/receta.service.ts`: `listarEmitidas` → `GET /recetas/emitidas`.
- [x] `hooks/useRecetas.ts`: `useMisEmisiones` (query key
      `[RECETAS_KEY, 'emitidas', query]`).
- [x] `pages/dashboard/MisEmisiones.tsx`: filtros por texto/estado, orden,
      paginación, tabla con hospital emisor y modal de edición con `RecetaForm` en
      `modo="editar"` (usa `receta.idHospital` y `receta.idPersona`).
- [x] `components/recetas/RecetasTable.tsx`: prop opcional `mostrarHospital`
      para la variante cross-hospital (Chip "Emitida en …", tabla ya agrupada
      por paciente).
- [x] `lib/dashboard-nav.ts`: ítem **Mis emisiones** en Clínica, junto a
      _Emitir receta_, `roles: ['SUPER_ADMIN','MEDICO']`, `permiso: 'recetas.ver'`.
- [x] `routes/AppRoutes.tsx`: ruta `/dashboard/recetas/emitidas` bajo la guarda
      `recetas.ver`.
- [x] Story `RecetasTable/MisEmisiones`.

## Tests

- [x] `server/tests/lote-service.test.ts`: filtra por el médico del actor,
      `hospitalId` opcional, 403 sin ficha; edición de receta propia emitida en
      otro hospital.
- [x] `server/tests/lote-routes.test.ts`: 200 con query reenviado al service,
      400 con estado inválido.
- [x] `client`: `typecheck` + `lint`.
- [x] `server`: `typecheck` + `lint` + `test`.

## Ajustes posteriores (volver, impresión cross-hospital y claridad de datos)

- [x] Cada listado navega a la receta con `?origen=emitidas|mis-recetas|recetas`.
      La vista imprimible usa ese origen para el botón **Volver a mis emisiones** /
      **Volver a mis recetas** / **Volver a recetas**. Sin parámetro, infiere el
      destino del rol activo. El destino se protege con el mismo `RequirePermiso`
      que la ruta: si otro rol de la sesión habilita la vista se ofrece el CTA de
      cambio de contexto; si ninguno la habilita se muestra un aviso de acceso
      denegado en pantalla. `/dashboard/mis-recetas` ahora declara
      `roles: ['PACIENTE']` en su guarda.
- [x] `obtenerRecetaDetalle` ya no aplica el gate hospitalario a recetas propias
      del paciente o del prescriptor, aunque el rol activo tenga `ver_todos` en otro
      hospital. El hospital sigue acotando a staff que ve recetas ajenas. Esto
      corrige la impresión fallida de recetas emitidas en un hospital donde el
      médico ya no tiene ese contexto activo.
- [x] `RecetasTable`: etiquetas explícitas en las filas (**Emitida en**,
      **Emitida**, **Vence**, **Último cambio**, **Última emisión**, **Pendientes**)
      para distinguir fecha de emisión, vencimiento y fecha del último cambio.
- [x] `RecetaImprimible`: el historial de estados pasa a una línea de tiempo con
      número de cambio, chip de estado, marca de **Vigente**, fecha rotulada
      (**Emitida el** / **Registrado el**) y responsable. El componente acepta
      `volverLabel` y `avisoVolver`; se agregaron las stories
      `RecetaImprimible/DesdeMisEmisiones` y `ConHistorial`.

## Ajustes de alcance, selector de médico y navegación

- [x] El historial de estados se muestra de más reciente a más antiguo (por
      `numero`, con `fecha` como desempate). El círculo verde y el chip
      **Vigente** marcan el cambio más reciente; la emisión queda al final.
- [x] `/dashboard/recetas` y su vista imprimible con `origen=recetas` excluyen
      a `PACIENTE`. El aviso de cambio de rol aparece solo si otro rol de la
      sesión habilita la vista; si no, se muestra acceso denegado. La ruta
      imprimible usa `RequireRecetaImpresion`, que elige la guarda según
      `origen` (o el rol activo si no viene el parámetro).
- [x] `GET /recetas` ahora es explícitamente "recetas del sistema": el gate
      `loteOpciones.recetasTodas` solo admite `SUPER_ADMIN`, `FARMACEUTA` y
      `AUDITOR`. El médico usa `/recetas/emitidas` y el paciente
      `/recetas/mias`. Se conservan las rutas públicas para no romper clientes;
      lo que cambia es el alcance por rol y el nombre interno del gate.
- [x] "Mis emisiones" permite a un rol con `recetas.ver_todos` elegir el médico.
      El query `GET /recetas/emitidas?idPersona=<uuid>` solo se honra con ese
      permiso; sin él el servidor responde 403 `EMISIONES_SIN_ALCANCE`. El
      selector se puebla con `GET /profesionales` filtrado a `tipo='medico'` y
      el filtro se conserva al imprimir y al volver.
- [x] El sidebar resalta solo la ruta más específica: en
      `/dashboard/recetas/emitidas` se pinta **Mis emisiones**, no **Recetas**.
      Se calcula con el `to` más largo que coincide con `location.pathname`
      (prefijo por segmento), en vez del `isActive` por prefijo de `NavLink`.

## Relacionado

- `docs/plans/020-recetas-paciente-estados.md`: mismo patrón de listado global
  por persona del actor (`/recetas/mias`).
- `docs/plans/013-farmacia-dispensacion.md`: ciclo de estados y reglas de
  "receta utilizable" que definen cuándo deja de ser editable.
