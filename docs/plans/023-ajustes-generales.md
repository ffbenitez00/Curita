# Plan 023 — Ajustes generales de tablas, alcance, farmacia, recetas y calendario

**Estado:** en implementación.

**Depende de:**

- `docs/plans/012-dashboard-rol-activo.md`: vista activa (rol + hospital).
- `docs/plans/013-farmacia-dispensacion.md`: stock, lotes, recetas y dispensación.
- `docs/plans/014-turnos-recepcion.md`: turnos, agenda y recepción.
- `docs/plans/020-recetas-paciente-estados.md`: recetas, estados y retiros.
- `docs/plans/021-historial-clinico-general.md`: historial clínico.
- `docs/plans/022-atencion-medica-sala-espera.md`: atención médica y cierre de consulta.

## Objetivo

Corregir un conjunto de inconsistencias transversales del producto:

1. Las tablas deben permitir scroll horizontal cuando el contenido no entra.
2. Los listados deben respetar el hospital de la vista activa. Los roles globales
   deben elegir explícitamente un hospital.
3. Farmacia debe usar el mismo hospital en Stock y Dispensar, ocultar recetas
   vencidas y no ofrecer lotes vencidos.
4. La cantidad a dispensar debe arrancar en `0`, no en `1`.
5. El calendario del paciente debe destacar los días con turnos disponibles y
   ofrecer una vista semanal con horas y médicos.
6. Los listados extensos del historial y de la consulta deben poder contraerse.
7. La atención médica debe validar correctamente diagnóstico/observaciones y
   marcar automáticamente el lado vacío cuando el otro tiene contenido.
8. Las recetas de la consulta deben emitirse en tanda al finalizar la atención.
9. El médico debe poder editar o dar de baja sus recetas desde la vista
   independiente de Recetas, con las restricciones definidas.

## Decisiones cerradas

| Tema                   | Decisión                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Scroll de tablas       | `DataTable` usa `Table.ScrollContainer` de HeroUI con ancho mínimo de contenido.                                                      |
| Alcance de hospital    | `useHospitalScope` normaliza la vista activa y el query. Roles globales eligen hospital en un gate bloqueante con logo y nombre.      |
| Farmacia               | Un único selector de hospital para Stock y Dispensar. El selector vive fuera de las pestañas.                                         |
| Recetas vencidas       | `GET /recetas` acepta `soloVigentes=true` y excluye vencidas. Farmacia lo usa para dispensar.                                         |
| Lotes vencidos         | `listarStock` excluye lotes vencidos y `dispensarReceta` rechaza un lote vencido con `409 LOTE_VENCIDO`.                              |
| Fecha de hoy           | Se centraliza en `hoyGmt3()`; no se usa `fechaDeHoy()` con UTC.                                                                       |
| Cantidad a dispensar   | Default `0`; el placeholder `1` se elimina.                                                                                           |
| Calendario paciente    | Días con disponibilidad resaltados; vista semanal con hasta 3 muestras `hora · médico` y `+N más`.                                    |
| Disponibilidad         | Se mantiene `GET /turnos?porPagina=100`; no se agrega endpoint nuevo.                                                                 |
| Listados contraíbles   | `HistorialBox` colapsable para turnos, estudios/condiciones y recetas/retiros. La lista de recetas de la consulta también se contrae. |
| Validación de atención | Si ambos campos están vacíos/genéricos se bloquea con advertencia. Si solo uno está vacío, se marca automáticamente como “sin”.       |
| Recetas en tanda       | `POST /recetas/lote` en una transacción, antes de finalizar el turno.                                                                 |
| Edición de recetas     | Solo el médico prescriptor, solo `disponible` y sin retiros.                                                                          |
| Baja de recetas        | Solo el médico prescriptor y solo `disponible`; se permite con retiros parciales. Vencidas/consumidas no se dan de baja.              |
| Baja lógica            | `receta.fecha_baja`; no se borran retiros ni historial.                                                                               |
| Permiso del médico     | Se agrega `recetas.ver` a `MEDICO`. La vista independiente muestra solo las recetas emitidas por ese médico.                          |
| Historial en atención  | No cambia: sigue mostrando todas las recetas del paciente, de cualquier médico.                                                       |

## 1. Scroll horizontal de tablas

- `client/src/components/ui/DataTable.tsx`: envolver la tabla en
  `Table.ScrollContainer` y aplicar un ancho mínimo al contenido.
- Verificar que las tablas con muchas columnas (recetas, turnos, usuarios,
  farmacia) scrolleen sin romper el layout.
- No cambiar la paginación ni el ordenamiento.

## 2. Alcance de hospital y gate global

- Nuevo hook `useHospitalScope`:
  - Con vista no global, el hospital es el de la vista activa.
  - Con vista global, el hospital sale del query `hospitalId` o queda `null`.
  - Sincroniza el query sin auto-seleccionar el primer hospital.
- Nuevo `SeleccionHospital`: tarjeta centrada y bloqueante con logo y nombre de
  cada hospital, similar a `SeleccionContexto`.
- `HospitalScopeSelect` se reutiliza en las páginas con vista no global.
- Páginas alcanzadas: Farmacia, Turnos, Recetas, Recepción, Sala de Espera,
  Usuarios y TurnoComprobante.
- “Programar tanda” queda deshabilitado hasta elegir hospital.
- Catálogo de fármacos sigue accesible sin hospital.
- En `TurnoComprobante`, priorizar `vistaActiva.idHospital`.

## 3. Farmacia consistente

- `Farmacia.tsx`: el selector de hospital y el gate quedan fuera de las
  pestañas Stock/Dispensar.
- Stock y Dispensar comparten el mismo `hospitalId`.
- Dispensar consulta recetas con `soloVigentes=true`.
- `DispensarPanel`: cantidad inicial `0`; sin placeholder `1`.
- `listarStock` excluye lotes vencidos.
- `dispensarReceta` rechaza lotes vencidos con `409 LOTE_VENCIDO`.
- Reemplazar `fechaDeHoy()` por `hoyGmt3()` en el módulo de lotes.

## 4. Calendario del paciente

- `SolicitarTurno`:
  - Los días con disponibilidad se resaltan con fondo, borde y conteo, no solo
    con un punto verde.
  - Vista semanal similar al calendario de tanda del admin.
  - Cada día muestra hasta 3 muestras `hora · médico` y `+N más`.
  - La vista semanal y la mensual comparten la misma consulta de disponibilidad.
- Mantener `GET /turnos?porPagina=100`.
- Los conteos pueden ser parciales por encima de 100 turnos; el día se resalta
  igual si hay turnos.

## 5. Listados contraíbles

- `HistorialBox`:
  - Props `colapsable` y `abiertoInicial`.
  - Encabezado botón con `aria-expanded`/`aria-controls` y chevron.
  - Contenido con `hidden print:block` para que la impresión siga completa.
- Aplicar a `TurnosVisitasBox`, `EstudiosCondicionesBox` y
  `RecetasRetirosBox`; `DatosPersonalesBox` queda siempre visible.
- `RecetasRetirosBox`: retiros de cada receta dentro de un `<details>` con
  `<summary>` “Retiros (N)”, abierto por defecto.
- `AtencionMedica`: la lista “Recetas de esta consulta (N)” se puede contraer;
  el botón “Emitir receta” sigue visible.

## 6. Validación de atención

- En `AtencionMedica.abrirFinalizacion()`:
  - `diagnosticoVacio` si está vacío o es `Sin diagnóstico`.
  - `observacionVacia` si está vacía o es `Sin observaciones`.
  - Si ambos están vacíos: error “Los campos están vacíos. Cargá un diagnóstico
    o una observación para finalizar.” y no abrir el modal.
  - Si solo uno está vacío: llamar a `cambiarSinDiagnostico(true)` o
    `cambiarSinObservaciones(true)`.
- Actualizar el texto de ayuda de `AtencionReporte`.
- El servidor mantiene la validación existente como red de seguridad.

## 7. Recetas en tanda al finalizar

### API

`POST /recetas/lote`

```ts
{
  hospitalId: string;
  idPaciente: string;
  recetas: Array<{
    idFarmaco: string;
    unidades?: number | null;
    dosis?: string | null;
    descripcion?: string | null;
    fechaVencimiento?: string | null;
  }>;
}
```

- Permisos: `requireHospital` (body), `requireMedico`, `recetas.emitir`.
- El médico sale de `actor.idPersona`.
- Repositorio: una transacción que inserta todas las recetas y todos los
  estados `disponible`.
- Respuesta `201 { ids: string[] }`.
- `POST /recetas` individual sigue existiendo para la vista independiente y
  valida que `idPersona` coincida con `actor.idPersona`.

### Cliente

- `RecetaForm` en la consulta no llama a la API: agrega a `recetasBorrador`.
- La lista permite quitar borradores y contraerse.
- Al finalizar:
  1. Si hay borradores, `crearRecetasLote`.
  2. Limpiar borradores.
  3. `registrarEstado` con `atendido`.
- Si falla la tanda, la atención queda abierta y los borradores se conservan.
- Si falla la finalización después de la tanda, reintentar no duplica recetas.
- El modal de confirmación lista las recetas pendientes y muestra el error de
  cualquiera de las dos mutaciones.

## 8. Editar y dar de baja recetas

### API

`PATCH /recetas/:id`

```ts
{
  hospitalId: string;
  idFarmaco: string;
  unidades?: number | null;
  dosis?: string | null;
  descripcion?: string | null;
  fechaVencimiento?: string | null;
}
```

- Permisos: `requireHospital` (body), `requireMedico`, `recetas.emitir`.
- Reglas: existe, mismo hospital, es el prescriptor, `disponible` y
  `unidadesRetiradas === 0`.
- Errores: `RECETA_NO_PROPIA` (403), `RECETA_NO_EDITABLE` (409),
  `RECETA_CON_RETIROS` (409).

`DELETE /recetas/:id?hospitalId=...`

- Permisos: `requireHospital` (query), `requireMedico`, `recetas.emitir`.
- Reglas: existe, mismo hospital, es el prescriptor y `disponible`.
- Vencidas/consumidas: `409 RECETA_YA_INUTILIZABLE`.
- Baja lógica: `fecha_baja = now()`, `fecha_actualizacion = now()`.
- Respuesta `204`.

### Datos de listado

- `RecetaListado` agrega `unidadesRetiradas`, `puedeEditar` y
  `puedeDarDeBaja`.
- `puedeEditar = esPropia && estado === 'disponible' && unidadesRetiradas === 0`.
- `puedeDarDeBaja = esPropia && estado === 'disponible'`.
- `RecetaDetalle` agrega `idPersona` del prescriptor.

### Permisos y alcance

- `MEDICO` recibe `recetas.ver`; no recibe `recetas.ver_todos`.
- `GET /recetas`:
  - `ver_todos`: todas las recetas del hospital.
  - Médico sin `ver_todos`: solo `idPersona = actor.idPersona`.
  - Paciente: solo `idPaciente = actor.idPersona`.
- `GET /recetas/:id`: `ver_todos`, paciente dueño o médico prescriptor.
- La atención sigue mostrando todas las recetas del paciente vía historial; no
  se filtra por prescriptor ni se cambia `GET /historial`.
- Re-ejecutar el seed para que `MEDICO` reciba `recetas.ver`.

### Cliente

- `RecetaForm` acepta `modo: 'crear' | 'editar'` y `receta`.
- `RecetasTable` agrega `onEditar`/`onDarDeBaja`; muestra acciones según los
  flags del servidor.
- `Recetas.tsx` agrega modal de edición y confirmación de baja.
- Se invalidan `RECETAS_KEY` y `HISTORIAL_KEY` al crear, editar o dar de baja.

## 9. Pruebas y validación

### Server

- `lote-service.test.ts`: alcance del médico, flags, detalle, lote, edición y
  baja, validación de `idPersona` contra el actor.
- `lote-routes.test.ts`: `POST /recetas/lote`, `PATCH /recetas/:id`,
  `DELETE /recetas/:id`, permisos y errores.
- `lote-repository.test.ts`: `unidadesRetiradas`, transacción de `crearRecetas`,
  `actualizarReceta`, `darDeBajaReceta`.
- `npm test`, `npm run lint`, `npm run typecheck`, `npm run format`.

### Client

- `npm run lint`, `npm run typecheck`, `npm run build`, `npm run format`.
- Storybook: edición en `RecetaForm`, acciones en `RecetasTable`, fixtures con
  los campos nuevos.
- Smoke manual:
  - Tablas angostas con scroll horizontal.
  - Vista global sin hospital: gate; vista no global: hospital fijo.
  - Farmacia Stock/Dispensar con el mismo hospital.
  - Recetas vencidas y lotes vencidos ocultos/rechazados.
  - Cantidad inicial `0`.
  - Calendario mensual/semanal con muestras y `+N más`.
  - Historial y lista de consulta contraíbles; impresión completa.
  - Atención: ambos vacíos bloquea; uno vacío se auto-marca.
  - Tanda de recetas al finalizar; reintento sin duplicados.
  - Edición/baja de recetas propias; restricciones por estado/retiros.
  - La atención sigue mostrando todas las recetas del paciente.

## Orden de implementación

1. Scroll de tablas y alcance/gate de hospital.
2. Farmacia, vencidos y cantidad `0`.
3. Servidor de recetas: permisos, alcance, flags, lote, edición y baja.
4. Cliente de recetas: tipos, services, hooks, formulario, tabla y página.
5. Atención: borradores, tanda y validación.
6. Listados contraíbles.
7. Calendario del paciente.
8. Tests, lint, typecheck, build, format y smoke tests.

## 10. Addendum — Ajustes de atención de turnos

### 10.1 Borradores de receta editables

- En `AtencionMedica`, las recetas agregadas como borrador deben poder editarse
  antes de finalizar la atención.
- Cada borrador muestra acción de edición (y opcionalmente quitar); al editar se
  reabre el formulario precargado y al guardar se actualiza el borrador en la
  misma posición, sin emitirlo.
- `RecetaForm` debe permitir textos configurables para uso como borrador
  (`title`/`description`/`confirmLabel`) para evitar el texto “Emitir receta”
  cuando la acción real es agregar un borrador.
- Texto recomendado para alta de borrador: título “Agregar receta a la consulta”,
  confirmación “Agregar a la consulta” (o “Guardar borrador” si se edita un
  borrador existente: “Guardar cambios”).

### 10.2 Persistencia de borrador de atención

- El progreso de la atención no debe perderse al cambiar de vista o recargar la
  página.
- Persistir por turno en `localStorage` con clave estable, por ejemplo
  `curita.atencion.borrador.<idTurno>`, incluyendo: diagnóstico, observación,
  flags “sin diagnóstico/sin observaciones”, borradores de recetas,
  `recetasPersistidas` y estado de UI relevante (p. ej. lista de recetas
  colapsada).
- Al montar `AtencionMedica`, hidratar desde storage si el borrador pertenece al
  mismo turno; guardar con `useEffect` ante cambios.
- Limpiar el borrador persistido al finalizar la atención exitosamente o cuando
  el turno ya no está en un estado editable (`en_atencion`/`en_espera` según
  corresponda).
- No persistir datos sensibles innecesarios fuera de lo ya visible en la
  consulta; el borrador es local al navegador.

### 10.3 Estados de turno: `atendido` vs `finalizado`

**Recomendación: mantener el estado canónico `atendido` y no renombrar el enum.**

- `atendido` ya está modelado en DB (`estado_turno_enum`), migraciones,
  transiciones, repositorio/service/routes, contratos TS, tests, seeds/fixtures
  e historial. Renombrarlo a `finalizado` requiere migración de enum/datos,
  actualización masiva de contratos y alto riesgo de regresión por poco beneficio
  funcional.
- Semánticamente “Atendido” es correcto para el dominio clínico (el paciente fue
  atendido). La acción de UI puede seguir llamándose “Finalizar atención”, como
  ya ocurre.
- Si se busca mayor claridad visual, hacer solo un cambio de etiqueta UI
  (barato): `ETIQUETAS_ESTADO_TURNO.atendido = 'Finalizado'` / ajustar textos
  relacionados, manteniendo el valor interno `atendido`. Antes de hacerlo,
  confirmar con producto porque impacta filtros, chips, historias y expectativas
  de usuarios existentes.
- No cambiar la máquina de estados sin una decisión explícita: el cierre actual
  `en_atencion -> atendido` con visita atómica sigue siendo válido.

### 10.4 Bloques reordenables y panel de consulta fijo

- Nuevo componente reutilizable `BloquesReordenables` (`client/src/components/ui`):
  recibe bloques con `id`, `etiqueta` y contenido ya renderizado, y permite
  reordenarlos arrastrando un handle de 3x3 puntos ubicado en la esquina
  superior derecha de cada bloque.
- El arrastre funciona con mouse y touch (pointer events), con auto-scroll al
  acercarse a los bordes del contenedor, y también con teclado (flechas
  arriba/abajo sobre el handle). El orden puede persistirse en `localStorage`
  con `storageKey`; si cambian los bloques, conserva los ids conocidos y agrega
  los nuevos al final.
- `HistorialClinico` usa el componente para **Turnos y visitas**, **Condiciones
  y estudios** y **Recetas y retiros**. `Datos personales` queda fijo arriba.
  Atención usa su propia clave (`curita.atencion.historial.bloques`) para no
  mezclar el orden con el resto del historial.
- En Atención (desktop, `xl+`) la página ocupa el alto disponible y las dos
  columnas tienen scroll independiente: el **Registro de la consulta** queda
  siempre visible mientras se recorre el historial del paciente. En pantallas
  menores se conserva el scroll normal de la página.

## 11. Addendum — Refactor `codigo_lote` y fixes recientes

**Estado:** implementado en código; DB local corregida manualmente por inconsistencia de migración.

### 11.1 Lotes: `codigo_lote` externo

- **Modelo**: se agregó `lote.codigo_lote` (`varchar(64)`, NOT NULL) como identificador externo ingresado por usuario. El UUID `lote.id` se mantiene como ID técnico interno.
- **Unicidad**: índice único por `(id_hospital, codigo_lote)` (`lote_hospital_codigo_lote_uidx`).
- **API**:
  - `POST /lotes` exige `codigoLote`.
  - `PATCH /lotes/:id` permite editar `codigoLote` (y requiere `hospitalId` para scope), validando unicidad por hospital.
  - `GET /lotes` permite búsqueda por `codigoLote` además de fármaco.
  - `GET /lotes/stock` devuelve `codigoLote` para selección/visualización en dispensación.
- **Server**: schema, migración, repository, service, controller, routes, schemas y seeds actualizados. Seeds asignan `codigoLote` determinístico.
- **Client**: tipos/services/hooks/UI actualizados; `LoteFormModal` permite alta con código y edición solo de `codigoLote`; tablas/dispensación muestran “Código de lote”.
- **Tests/fixtures**: actualizados para incluir `codigoLote` donde corresponde.

### 11.2 Migración / incidente DB local

- **Incidente**: `GET /lotes` devolvía 500 porque la migración `0016_nice_archangel.sql` figuraba aplicada en `drizzle.__drizzle_migrations`, pero la columna `codigo_lote` no existía en la tabla `lote`. El repositorio ya consultaba `lote.codigo_lote`.
- **Fix local aplicado**: backfill determinístico de `codigo_lote` para lotes existentes, `SET NOT NULL` y creación del índice único por hospital+código. Verificado con consulta real del repositorio (`listar`) OK.
- **Acción recomendada**: ante entornos con historial de migraciones inconsistente, verificar esquema real vs journal/migrations antes de asumir que “la migración está aplicada”. No editar migraciones ya aplicadas; usar migración correctiva o procedimiento controlado según el entorno.

### 11.3 UX Farmacia / Recetas / Mis turnos (resumen)

- Farmacia: tabs **Stock - Dispensar - Catálogo**, default Stock; chip de hospital debajo de tabs en esquina opuesta a acciones; Stock con “Recibir lote” junto al buscador; Dispensar con botón “Buscar” y selección resaltada.
- Stock/Dispensar: selector de fármaco paginado, seleccionable con búsqueda vacía, selección con efecto visible; modal de lote permite elegir fármaco explícitamente.
- Recetas staff: layout tipo Stock; agrupadas por paciente; expandir recetas bajo paciente (uno a la vez); paginación por pacientes/usuarios (`paginarPorPaciente`, `totalPacientes`).
- Mis recetas: agrupadas por fármaco en tabla.
- Mis turnos: tabla, default más reciente a más antigua, orden solo por fecha, paginación 10; contrato `orden/direccion`.
- Sala de espera: chip de hospital sin overflow, ancho por contenido, alineado a izquierda.

### 11.4 Errores 403 en Farmacia y gateo de queries

- **Causa**: el cliente disparaba queries de lotes/stock/recetas aunque la pestaña activa o el rol no tenían permiso/contexto para usarlas. El backend respondía correctamente 403.
- **Fix aplicado**:
  - `Farmacia.tsx`: gatea `useLotes` por `pestaña=stock && lotes.ver && hospitalId`; gatea recetas de dispensar por `pestaña=dispensar && recetas.dispensar && recetas.ver && paciente`; gatea stock de receta por `recetas.dispensar && lotes.ver && hospitalId && receta`.
  - Mensajes explícitos de permiso en UI cuando falta `lotes.ver`/`recetas.ver`.
  - `DispensarPanel` muestra errores reales de carga de recetas/stock; `LotesTable` acepta `errorMessage`.
  - Hooks `useLotes`/`useRecetas` exponen `error` y no quedan en `isPending` cuando `enabled=false`.
  - `api-errors.ts` traduce 403/`PERMISO_INSUFICIENTE`/`ROL_NO_SELECCIONADO`/`FORBIDDEN` a mensajes legibles.

### 11.5 Validación ejecutada

- `npm run typecheck` en `client`: OK.
- `npm run typecheck` en `server`: OK.
- `npm test -- --run tests/lote-routes.test.ts tests/lote-repository.test.ts` en `server`: OK (2 archivos, 106 tests).
- Pendiente: smoke manual completo post-fix DB/403, y tests focalizados adicionales de recetas/turnos si se tocan en la próxima pasada.

## 12. Plan de ejecución — evitar llamadas innecesarias por permisos/contexto

**Estado:** en progreso (primera pasada aplicada).

Objetivo: eliminar 403 ruidosos y estados confusos evitando que el frontend consulte endpoints que la vista activa no necesita o no puede usar. **El backend sigue siendo la autoridad de autorización**.

### 12.1 Regla de implementación

Una query solo se dispara si se cumplen todas:

1. **Permiso**: el rol/vista activa tiene el permiso requerido por el endpoint.
2. **Contexto**: hay IDs requeridos (`hospitalId`, `idPersona`, `idTurno`, etc.).
3. **UI activa**: la pestaña/modal/panel que consume el dato está activo.
4. **Estado válido**: no consultar con rangos inválidos, búsquedas cortas sin intención, o formularios cerrados.

### 12.2 Inventario inicial de puntos a revisar

| Área              | Archivo                                         | Query/llamada                            | Riesgo                                     | Acción propuesta                                                                    |
| ----------------- | ----------------------------------------------- | ---------------------------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------- |
| Farmacia          | `client/src/pages/dashboard/Farmacia.tsx`       | `useCondiciones()`                       | Carga siempre, aunque no se edite catálogo | Gatear por pestaña Catálogo y/o modal/form de fármaco abierto                       |
| Recepción         | `client/src/pages/dashboard/Recepcion.tsx`      | `useTurnos`                              | Llama turnos solo por hospital             | Gatear por permiso de recepción/lectura de turnos + hospital                        |
| Sala de espera    | `client/src/pages/dashboard/SalaEspera.tsx`     | `useSalaEspera`                          | Polling por hospital sin gate de permiso   | Gatear por permiso de sala/atención + hospital; sin polling si no aplica            |
| Turnos            | `client/src/pages/dashboard/Turnos.tsx`         | `useUsuarios`, `useTurnos`, consultorios | Carga datos aunque falte permiso           | Gatear por `turnos.programar/gestionar/ver` según bloque                            |
| Solicitar turno   | `client/src/pages/dashboard/SolicitarTurno.tsx` | `useTurnos` múltiples                    | Múltiples queries para opciones/calendario | Revisar permisos/contexto de vista paciente; evitar consultas fuera de flujo activo |
| Mis turnos        | `client/src/pages/dashboard/MisTurnos.tsx`      | `useTurnos` opciones/mis turnos          | Puede consultar sin contexto válido        | Mantener rango válido; gatear por sesión/vista paciente                             |
| Hooks base        | `client/src/hooks/usePacientes.ts`              | `enabled ?? true`                        | Default permisivo                          | Exigir `enabled` explícito o args requeridos; default conservador                   |
| Hooks base        | `client/src/hooks/useUsuarios.ts`               | `enabled: true`                          | Puede disparar sin permiso/contexto        | Gatear por `usuarios.ver` y contexto de hospital/scope                              |
| Hooks base        | `client/src/hooks/useTurnos.ts`                 | `useConsultorios` por hospital           | Carga consultorios sin permiso             | Agregar `enabled/opciones` y gatear desde páginas                                   |
| Dashboard general | varias páginas                                  | queries al montar                        | 403 innecesarios                           | Auditoría por página: permiso requerido, contexto, tab activa                       |

### 12.3 Cambios técnicos por capa

- **Hooks**: aceptar `opciones.enabled` donde falte; exponer `error`; cuando `enabled=false`, retornar `isPending=false` y no disparar fetch. Mantener keys estables.
- **Páginas**: calcular `puedeVerX` con `useTienePermiso`; combinar con pestaña activa y IDs requeridos. Renderizar estado “sin permiso” o “seleccioná contexto” sin disparar request.
- **Componentes**: recibir `errorMessage`/`isError` cuando el dato es crítico para la acción, evitando confundir error con vacío.
- **Errores**: mantener mapeo de 403 a mensajes claros; no usar toast genérico para fetches automáticos no autorizados.

### 12.4 Orden de implementación

1. Inventario endpoint→permiso→página/hook (lotes, recetas, turnos, usuarios, pacientes, estudios, auditoría, condiciones, hospitales).
2. Normalizar hooks base con `enabled`/`error`/pending coherente.
3. Aplicar gateo en páginas de mayor ruido: Recepción, Sala de espera, Turnos, Solicitar turno/Mis turnos.
4. Completar resto de dashboard (Auditoría, Usuarios, Pacientes, Estudios, Recetas, Condiciones, Hospitales).
5. Smoke manual por rol/vista: confirmar en Network que no hay 403 innecesarios al navegar; solo aparecen requests permitidos y necesarios.

### 12.5 Criterios de aceptación

- Navegar por dashboard con rol sin permiso no genera requests 403 innecesarios para datos no usados por la vista activa.
- Cuando falta permiso, la UI muestra mensaje claro y no estado vacío engañoso.
- Cuando hay permiso y contexto, los datos cargan normalmente.
- `typecheck` client/server OK; tests focalizados de hooks/páginas tocadas OK.

### 12.6 Avance aplicado

- **Hooks base normalizados**:
  - `useCondiciones`: acepta `enabled`, expone `error`, `isPending` respeta `enabled`.
  - `usePacientes`: `enabled` default conservador en comportamiento (`opciones.enabled ?? true`), expone `error`, `isPending` respeta `enabled`.
  - `useUsuarios`: acepta `enabled`, `isPending` respeta `enabled`.
  - `useHospitales` (de `useUsuarios.ts`): acepta `enabled`; no consulta endpoint global cuando está deshabilitado; retorna `error`.
  - `useTurnos` / `useSalaEspera` / `useConsultorios`: `enabled` explícito, `isPending` respeta `enabled`, exponen `error`.
  - `useAuditoria`: acepta `enabled`, expone `error`, `isPending` respeta `enabled`.
  - `useFarmacos`: `useBuscarFarmacos` acepta `enabled`; `useFarmacoDetalle`, `usePrincipiosActivos` y `useExcipientes` aceptan `enabled`, exponen `error` y `isPending` respeta `enabled`.
  - `useEstudios`: `useCatalogoCondicionesEstudios` acepta `enabled`.
  - `useProfesionales`: `useEspecialidades` acepta `enabled`.
- **Páginas gateadas**:
  - `Farmacia`: `useCondiciones` solo con catálogo activo y formulario abierto; `buscarFarmacos` para contraindicación solo cuando aplica.
  - `Recepción`: turnos solo si hay hospital y permiso (`turnos.recepcionar` o `turnos.asignar`); mensaje de permiso si no aplica.
  - `SalaEspera`: consulta/polling solo con hospital y `turnos.atender`; mensaje de permiso si no aplica.
  - `Turnos`: datos (turnos/médicos/consultorios) solo con hospital y permiso de turnos (`ver/programar/gestionar`); mensaje de permiso si no aplica.
  - `SolicitarTurno`: queries de opciones/mes/semana/día solo con paciente identificado y filtros/contexto válidos.
  - `MisTurnos`: queries solo con vista activa resuelta y rango válido.
  - `Condiciones`: listado gateado por `condiciones.ver`.
  - `Usuarios`: listado gateado por `usuarios.ver`.
  - `Recetas`: listado gateado por `recetas.ver`; mensaje de permiso.
  - `Pacientes`: listado gateado por `pacientes.ver`.
  - `Hospitales`: listado gateado por `hospitales.ver`.
  - `EmitirReceta`: gatea por `recetas.emitir`, `pacientes.ver` y `farmacos.ver`; no busca pacientes/fármacos/alertas sin permisos/contexto.
  - `Estudios`: catálogo de condiciones gateado por `estudios.ver`.
  - `MisEstudios`: listado/catálogo gateados por permisos de estudios y vista activa; CTA de subir solo con `estudios.subir`.
  - `HistorialPaciente`: gatea por `historial.ver` y vista activa; muestra estado “sin permiso”.
  - `MiHistorial`: gatea por `historial.propio` y vista activa; muestra estado “sin permiso”.
  - `Profesionales`: gatea listado/especialidades por `profesionales.ver` (o `gestionar` para modal); muestra estado “sin permiso”.
  - `DashboardOverview`: el resumen ya estaba gateado a SUPER_ADMIN global; se mantuvo.
- **Fix de timing de vista activa**: `VistaProvider` ahora sincroniza `curita.rol.activo` en memoria/localStorage al inicializar/recuperar la vista activa, antes de depender del efecto de persistencia. Esto reduce requests tempranas con `X-Rol-Activo` desfasado (caso típico SUPER_ADMIN entrando a dashboard/resumen).
- **Validación**: `npm run typecheck` OK en `client` y `server`.

### 12.7 Pendientes

- Smoke manual por rol/vista en Network: confirmar ausencia de 403 innecesarios en navegación normal, especialmente al entrar como SUPER_ADMIN global al dashboard y al cambiar de vista.
- Revisar si `MisEstudios` debe usar un endpoint propio de paciente (`/estudios/mios` o filtro por dueño) si el backend actual exige `estudios.ver` para listar; hoy el gateo evita ruido, pero el contrato de permisos puede requerir ajuste funcional aparte.
- Auditar hooks/páginas menos transitadas por fetches automáticos al montar (dashboard widgets futuros, modales con catálogos) y aplicar el mismo patrón `permiso + contexto + UI activa`.

## 13. Addendum — Tanda de turnos, estado `inactivo` y recepción con consultorio

**Estado:** implementado (código + migración + tests). Sin cambios de dependencias.

### 13.1 Formulario de tanda (`TandaFormModal`)

- Se mantiene la elección de **médico** y **especialidad**.
- **Fechas por defecto**: desde hoy hasta hoy + 6 días (rango inclusivo de 7 días,
  `sumarDias(hoyGmt3(), 6)`).
- **Días de la semana**: lunes a viernes marcados; sábado y domingo desmarcados.
- **Horas en formato 24 h** y solo se pide **hora inicio**. La **hora fin** se
  calcula (`inicio + cantidad × duración`), se muestra en un input de solo
  lectura y no es editable.
- **Orden de inputs**: Cantidad de turnos → Duración de turnos → Hora inicio →
  Hora fin (no editable).
- **Duración** como selector con la serie 10, 15, 20, 30, 45, 60, 90 y 120
  minutos (máximo 2 horas).
- El formulario **ya no da de alta consultorios**: solo elige uno existente. El
  alta de consultorio pasó a la sección **Consultorios**, debajo del calendario
  en `Turnos.tsx`.
- El servidor mantiene la validación de que la franja sea divisible por la
  duración (la duración se deriva de `franja / cantidadTurnos`).

### 13.2 Estado `inactivo`

- Nuevo valor en `estado_turno_enum` (primer valor, antes de `disponible`):
  migración `0018_omniscient_rumiko_fujikawa.sql`
  (`ALTER TYPE ... ADD VALUE 'inactivo' BEFORE 'disponible'`).
  **Requiere `npm run db:migrate` en cada entorno**: sin la migración aplicada el
  alta de una tanda inactiva falla con `invalid input value for enum
estado_turno_enum: "inactivo"` (500).
- Etiqueta UI: **Inactivo**; estilo neutro (`bg-zinc-100 text-zinc-600`).
- Un turno `inactivo` **no aparece** en el portal del paciente ni puede
  solicitarse: el portal filtra por `disponible` y `asignarTurno` exige ese
  estado.
- **Transiciones** (`server/src/modules/turno/turno.service.ts`):
  `inactivo → disponible | cancelado`. Nunca pasa directo a reserva.
- `inactivo` se suma a los estados que admiten **baja** y **cambio de
  consultorio** (servidor y cliente).
- Al programar una tanda se puede elegir:
  - **Publicar al crearla** (checkbox `publicarInmediatamente`, default `true`):
    la tanda nace `disponible`.
  - Desactivarlo: la tanda nace `inactiva` para publicarla después.
- `POST /turnos/tandas` acepta `publicarInmediatamente` (default `true`) y el
  service lo mapea a `estadoInicial` del repositorio.

### 13.3 Publicación desde el calendario

- Nuevo endpoint **`POST /turnos/publicar`** (`turnos.gestionar`) con body
  `{ hospitalId, ids[] }`; responde `{ publicados, omitidos }` con motivos
  `no_encontrado` y `estado_no_habilitado`.
- El repositorio solo publica los turnos que siguen `inactivos` y vigentes;
  tomados, atendidos, cancelados o dados de baja se omiten. No hay republicación.
- **Cliente**: `publicarTurnos` en `services`, `usePublicarTurnos` en `hooks` y
  botón **Publicar (n)** en la barra de selección de `Turnos.tsx`, visible solo
  cuando la selección contiene turnos inactivos.
- La selección del calendario (`puedeDarseDeBaja`) ahora incluye `inactivo`, de
  modo que se pueden seleccionar, publicar, cambiar de consultorio o dar de baja.
- La baja múltiple y la publicación muestran un modal de confirmación que
  advierte qué estados se omiten.

### 13.4 Recepción exige consultorio

- **Cliente**: `RecepcionTable` muestra “Sin consultorio: elegilo para
  recepcionar”; al recepcionar, `Recepcion.tsx` abre `TurnoConsultorioModal` en
  modo obligatorio, asigna el consultorio y recién después registra el estado.
  Si no se elige consultorio, no se recepciona.
- **Servidor**: `registrarEstado` exige consultorio para `en_espera` y
  `atendido`; responde `CONSULTORIO_REQUERIDO` si falta.
- Test agregado en `server/tests/turno-service.test.ts` para el caso sin
  consultorio.

### 13.5 Fix de keys duplicadas en modales

- `AsignarTurnoModal` y `TurnoConsultorioModal` en `Turnos.tsx` compartían el
  fallback `sin-turno` cuando no había turno seleccionado. Al renderizarse a la
  vez, React avisaba “Encountered two children with the same key,
  `sin-turno`”.
- Ahora cada modal usa un fallback propio (`asignar-turno-vacio` y
  `consultorio-turno-vacio`), manteniendo el reset por turno cuando sí hay uno
  seleccionado.

### 13.6 Validación ejecutada

- `server`: `npm run typecheck` OK; `vitest` de `turno-service`,
  `turno-repository` y `turno-routes` → 181 tests OK.
- `client`: `npm run lint` OK (solo warnings preexistentes de Storybook) y
  `npm run build` OK.
- Prettier aplicado a todos los archivos tocados.
- Smoke manual (UI en `/dashboard/turnos`): el formulario muestra el orden
  Cantidad → Duración → Hora inicio → Hora fin (no editable), los defaults
  hoy → hoy + 6 con lunes a viernes marcados y el checkbox de publicar; la
  sección **Consultorios** aparece debajo del calendario y el calendario marca
  los turnos inactivos con su badge y el botón `Publicar (n)`.
- Smoke de API con `recepcion1_castro@curita.com`: alta de tanda inactiva
  (`201`, 6 turnos), publicación selectiva, republicación omitida
  (`estado_no_habilitado`), baja de dos turnos y cambio de consultorio de un
  inactivo. Los turnos de prueba se borraron después (la base quedó en 271).

## 14. Addendum — Datos de demostración y permiso de tanda para recepción

**Estado:** implementado y aplicado sobre la base local: 5 hospitales, 34 cuentas
de personal, 21 pacientes, 273 turnos, 25 visitas, 28 recetas y 26 estudios con
adjunto. Sin dependencias nuevas.

### 14.1 Fix — Recepción puede cargar tandas

- El rol `RECEPCIONISTA` ahora incluye `turnos.programar` (alta de tanda y de
  turno suelto) y `turnos.gestionar` (publicar inactivos, baja y cambio de
  consultorio).
- Motivo: el flujo de mostrador tiene que poder armar la agenda y publicar la
  tanda inactiva sin pedir la cuenta de administración.
- Verificación: `GET /auth/me` con `recepcion1_castro@curita.com` devuelve
  `turnos.programar` y `turnos.gestionar`; el alta de tanda
  (`POST /turnos/tandas`) y la publicación (`POST /turnos/publicar`) exigen
  exactamente esos permisos.

### 14.2 Usuarios de demostración

- Formato de correo: `rolNum_hospital@curita.com`. Slugs usados: `castro`,
  `bouquet`, `heller`, `policlinico` y `almafuerte`.
- Cada hospital tiene: 1 `HOSPITAL_ADMIN`, 2 `MEDICO` (Castro tiene 3), 1
  `FARMACEUTA`, 1 `RECEPCIONISTA` y 1 `ENFERMERO`.
- Excepciones al formato: `admin@curita.com` (`SUPER_ADMIN`),
  `paciente@curita.com` y las cuentas de portal de pacientes.
- `auditor1_castro@curita.com` queda anclado al Castro porque el trigger
  `validar_usuario_rol_alcance` solo admite como globales a `SUPER_ADMIN` y
  `PACIENTE`.
- Todas las cuentas usan `CuritaDemo1234` y quedan con
  `must_change_password = false`.
- Cada médico queda asociado a su especialidad en `medico_especialidad`
  (Clínica médica, Cardiología, Pediatría o Traumatología según el hospital).

### 14.3 Actividad clínica sembrada

- **21 pacientes con historia**: cada uno con **1–2 turnos visitados** (25
  visitas: 17 pacientes con una y 4 con dos), 28 recetas y 26 estudios, cada
  estudio con un adjunto PDF genérico (`informe-estudio-demo.pdf`). El archivo
  se escribe en `ESTUDIOS_DIR` con clave `seed-estudio-<uuid>.pdf`.
- **273 turnos**: 248 futuros y 25 históricos (los de las visitas).
- **Castro (demo principal)**: medicina general de lunes a viernes en las
  semanas del **7 al 11** y del **14 al 18 de diciembre de 2026**, 6 slots de
  30 minutos por día; cardiología y pediatría en fechas puntuales; tanda
  **inactiva** del 21 al 23 de diciembre para publicar desde el calendario.
- **Resto de los hospitales**: al menos dos especialidades por hospital y dos
  médicos con turnos en la semana del 7 de diciembre.
- Los ids de turnos, visitas, recetas y estudios son determinísticos (SHA-1 de
  una clave estable), así que volver a correr el seed no duplica datos.

### 14.4 Catálogo

- Los fármacos y los lotes quedan como estaban.
- Se corrigieron contraindicaciones para que tengan sentido clínico:
  - **condición ↔ fármaco**: se quitó `Paracetamol 500 mg ↔ Fiebre` (el
    paracetamol es antitérmico, no está contraindicado en fiebre).
  - **fármaco ↔ fármaco**: quedan `AAS ↔ Ibuprofeno`,
    `Amoxicilina ↔ Amoxicilina + ácido clavulánico`, `Enalapril ↔ Losartan`,
    `Ibuprofeno ↔ Enalapril` e `Ibuprofeno ↔ Losartan`.

### 14.5 Limpiar y repoblar la base

El seed es idempotente, pero **no borra** lo que ya existe. Para dejar la base
como una demo limpia, desde la raíz del repo:

```bash
# 1. Respaldar (opcional pero recomendado)
docker compose stop server
docker compose exec -T db sh -c "pg_dump -U curita -d curita -Fc -f /tmp/curita-backup.dump"
docker compose cp db:/tmp/curita-backup.dump ./curita-backup.dump

# 2. Borrar datos y migraciones aplicadas (conserva la base y el rol)
docker compose exec -T db psql -U curita -d postgres -c \
  "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='curita' AND pid <> pg_backend_pid();"
docker compose exec -T db psql -U curita -d curita \
  -c "DROP SCHEMA IF EXISTS drizzle CASCADE;" \
  -c "DROP SCHEMA public CASCADE;" \
  -c "CREATE SCHEMA public;"

# 3. Migrar desde el host (usa DATABASE_URL de server/.env)
cd server && npm run db:migrate && cd ..

# 4. Reconstruir el server y sembrar dentro del contenedor
#    (así los PDFs quedan en el volumen /data/estudios)
docker compose build server
docker compose up -d server
docker compose exec -T server node dist/db/seed.js
```

Si se corre `npm run db:seed` desde el host, los adjuntos se escriben en
`server/uploads/estudios` (o en el `ESTUDIOS_DIR` del `.env`), no en el volumen
de Docker; en ese caso hay que copiarlos al contenedor o usar el mismo
directorio.

### 14.6 Validación ejecutada

- `server`: `npm run typecheck`, `npm run lint` y `npm test` → 68 archivos y
  1286 tests OK.
- Seed ejecutado dos veces sobre una base descartable: la segunda corrida
  inserta 0 filas (idempotencia).
- API: login de `admin1_castro`, `medico1_castro`, `farmacia1_castro` y
  `recepcion1_castro`; listado de turnos del Castro (76 turnos entre el 7 y el
  18/12), 21 pacientes, estudios del DNI `28000001` y descarga del adjunto
  (`200 application/pdf`, 726 bytes, cabecera `%PDF-`).

## 15. Addendum — Ajustes de UI: acciones de pacientes, iconos, vista previa y registro

**Estado:** implementado en `client`. Sin dependencias nuevas, sin cambios de
contrato ni de base de datos.

### 15.1 Pacientes: ficha de solo lectura y acciones en el menú de la fila

- `PacienteFichaModal` quedó como **ficha de solo lectura**, con la misma
  estética que la ficha de `/dashboard/usuarios`: título `Ficha de paciente`,
  descripción `nombre apellido · DNI` y un `dl` en `sm:grid-cols-2` con labels
  muted (`text-primary-dark/60`) y valores `font-medium`.
- Datos que muestra: documento, fecha de nacimiento, sexo, obra social,
  teléfono, email y domicilio (los mismos que ya tenía la ficha). Los campos
  vacíos se muestran como `—`, igual que en usuarios.
- La ficha **ya no tiene botones de acciones**: las acciones viven en el menú de
  tres puntos de la fila, junto a **Ver ficha**:
  - **Ver ficha** (siempre).
  - **Editar ficha** (`pacientes.gestionar`).
  - **Turnos** (`turnos.recepcionar`): abre `/dashboard/recepcion` con el DNI
    preseleccionado.
  - **Estudios** (`estudios.verificar`): abre `/dashboard/estudios` con el DNI
    preseleccionado.
  - **Historial clínico** (`historial.ver` **y** vista `HOSPITAL_ADMIN` /
    `SUPER_ADMIN`).
- **Por qué el historial queda solo para administradores:** `historial.ver` lo
  tienen también `MEDICO` y `ENFERMERO`, pero el servidor solo devuelve el
  historial de staff cuando el paciente está recepcionado en el hospital activo
  (o la vista es de administración). Desde el listado no se puede saber si está
  recepcionado, así que ofrecerlo a esos roles siempre terminaba en error. El
  historial del paciente recepcionado se sigue abriendo desde recepción/atención.

### 15.2 Iconos en profesionales y farmacia

- `Profesionales.tsx`: **Profesión adicional** (`Briefcase`) y **Especialidades**
  (`Stethoscope`) ahora llevan icono, como el resto de los menús de acciones.
- `LotesTable.tsx`: **Editar** en el stock de lotes usa `Pencil`; el alta, la
  baja y el descarte ya tenían icono.

### 15.3 Vista previa de archivos

- **Estudios:** en `EstudioDetalleModal` (portal del paciente) y en
  `VerificarEstudioModal` (staff) el **nombre del adjunto es un enlace** que abre
  el archivo en una pestaña nueva. El botón **Descargar** se mantiene.
- El adjunto es privado, así que el enlace no apunta al servidor: apunta a la
  ruta interna `/adjuntos/estudios/:idEstudio/:idAdjunto` (helper
  `urlVistaAdjunto`). Esa página (`pages/AdjuntoEstudioPreview.tsx`) pide el
  archivo con `GET /estudios/:id/adjuntos/:id`, usando token y vista activa, y lo
  muestra desde un blob local: imágenes con `<img>` y PDFs en un `<iframe>`.
  Incluye su propio botón de descarga y un estado de error de permisos.
  - Al no haber un enlace público, no se exponen archivos privados ni se agrega
    un endpoint nuevo: el que ya existía hace la autorización.
  - El acceso sigue bloqueado si el usuario no tiene permiso o la sesión venció;
    la página muestra el mensaje del 403 en vez del archivo.
- **Carga de lote:** en `LoteFormModal`, una vez elegida la imagen del remito, su
  nombre actúa como botón y despliega la vista previa **dentro del mismo modal**
  (bloque «Vista previa del remito» con la imagen y un enlace **Descargar**).
  Se usa `URL.createObjectURL` sobre el archivo local y la URL se libera al
  cambiar de archivo o cerrar el modal. Se eligió la vista interna en lugar de
  una pestaña nueva porque los navegadores pueden bloquear la apertura de URLs
  `blob:` y el remito no tiene una ruta pública (nunca se sube sin leerlo).

### 15.4 Registro de paciente con DNI precargado

- **Síntoma:** al ingresar un DNI que ya tenía ficha de recepción, el aviso pedía
  la fecha de nacimiento, pero no aparecía ningún input; el primer clic en
  **Continuar** no avanzaba y el segundo sí.
- **Causa:** el aviso se mostraba en el paso **Documento**, donde no existe el
  campo de fecha (está en **Datos personales**), y el botón Continuar estaba
  deshabilitado mientras corría la verificación en segundo plano disparada por el
  `blur` del DNI.
- **Corrección:**
  - El botón **Continuar** ya no se deshabilita por la verificación del `blur`;
    usa un estado propio `isAdvancing` que solo bloquea durante el avance (evita
    el doble clic).
  - La respuesta de disponibilidad se aplica en un único lugar
    (`aplicarResultadoDocumento` de `SignUpContext`), usado tanto por el `blur`
    como por **Continuar**: marca la cuenta existente, precarga la ficha
    verificada o deja el aviso para pedir la fecha.
  - Al avanzar desde **Documento**, el flujo pasa a **Datos personales** con el
    aviso y el input de fecha visibles; al completarla se vuelve a consultar la
    disponibilidad y se precargan los datos.
  - Si la ficha detectada **no tiene** fecha de nacimiento registrada, el aviso
    dice que se completen los datos manualmente en vez de pedir una fecha que el
    servidor no podría comparar.

### 15.5 Validación ejecutada

- `client`: `npx tsc -b` sin errores, `npm run build` OK y `npm run lint` sin
  errores (solo los warnings preexistentes de Storybook).
- Smoke manual con la UI:
  - **Administración** (`admin1_castro`): el menú de la fila muestra Ver ficha,
    Editar ficha, Turnos, Estudios e Historial clínico; la ficha se ve con el
    formato de usuarios (dos columnas, `—` en los vacíos).
  - **Medicina** (`medico1_castro`): el mismo menú solo muestra Ver ficha y
    Estudios (sin edición, sin historial).
  - **Recepción** (`recepcion1_castro`): muestra Ver ficha, Editar ficha y
    Turnos.
  - **Profesionales:** el menú muestra los iconos de profesión y especialidades.
  - **Farmacia:** el lote desplegado muestra el icono de editar en su menú; con
    rol FARMACEUTA e IA de imagen habilitada, al adjuntar una foto del remito su
    nombre despliega la vista previa dentro del modal, con **Descargar** y cierre.
  - **Estudios:** el nombre del adjunto abre
    `/adjuntos/estudios/:idEstudio/:idAdjunto` en otra pestaña, con el PDF
    embebido y su botón de descarga.
  - **Registro:** con el DNI `28000001` (ficha de recepción sin cuenta) el primer
    clic en Continuar lleva a Datos personales, muestra el aviso y el campo de
    fecha; al ingresar `1978-05-14` se precargan nombre, apellido, sexo,
    teléfono y domicilio y el aviso cambia a “Precargamos los datos de tu
    ficha”.

## 16. Addendum — Asistente por rol, recepción y recarga de listados

**Estado:** implementado en `client` y `server`. Sin dependencias nuevas, sin
cambios de base de datos ni de contrato existente.

### 16.1 Asistente: saludo, permisos reales y navegación sin URLs

- **Saludo inicial:** con el historial vacío el chat muestra `Hola {nombre}!`
  (nombre de pila de `session.persona`) y una línea de ayuda. No se guarda como
  mensaje del historial: desaparece al empezar la conversación.
- **Sugerencias por rol:** las propuestas salen del catálogo que ya devuelve
  `GET /ia/rutas` filtrado por permisos. Cada formulario declara ahora el
  **permiso de gestión** que exige (`FormularioIA.permiso`):
  - `paciente` → `pacientes.crear`
  - `profesional` → `profesionales.gestionar`
  - `farmaco` → `farmacos.gestionar`
  - `lote` → `lotes.recibir`
  - `receta` → `recetas.emitir`
    Un formulario se ofrece solo si el actor puede abrir su vista **y** tiene ese
    permiso. Antes alcanzaba con ver la sección: FARMACEUTA veía «Nuevo paciente»
    aunque no pudiera darlo de alta. Lo mismo aplica al `formularioSugerido` de
    `POST /ia/asistente`, que ahora devuelve `null` si falta el permiso de
    gestión. El permiso viaja en la respuesta para que el cliente no tenga que
    duplicar la regla.
- **Revalidación en base de datos:** el middleware ya relee los permisos de la
  vista activa en cada request. El prompt lo hace explícito: recibe los
  permisos efectivos “revalidados en la base de datos para esta consulta” y la
  instrucción de no afirmar que una acción se puede hacer si su permiso no
  figura en esa lista, aunque el usuario diga lo contrario. Si la acción no está
  habilitada, responde el mensaje genérico de acceso y no propone el formulario.
- **Enter envía:** en el `TextArea` del asistente, `Enter` envía la consulta y
  `Shift+Enter` conserva el salto de línea (se usa `form.requestSubmit()`).
- **Sin URLs ni enlaces en las respuestas:** `Markdown` descarta las URLs crudas
  (`http(s)://…`) y muestra los enlaces `[texto](ruta)` como texto plano. El
  modelo además recibe la instrucción de no incluir enlaces. La navegación queda
  solo en la fila de **accesos** debajo de la respuesta, que el servidor valida
  contra el catálogo de rutas.
- **Carga guiada sin consulta nueva:** el botón **Cargar X** ya no dispara un
  prompt al modelo. Solo navega a la vista del formulario y lo abre (mediante
  `registrarApertura`, con apertura pendiente si la página todavía no montó).
  Antes de navegar, el chat muestra un aviso local con los campos obligatorios
  que va a pedir, por ejemplo «Para cargar Nuevo fármaco necesito: Nombre
  comercial, GTIN (14 dígitos)». Los datos se pueden seguir pasando por chat una
  vez abierto el formulario. Se eliminaron `usePedirDatosIA`, `registrarChat` y
  el callback `pedirChat` del contexto, que quedaron sin uso.

### 16.2 Recepción: catálogo de tanda, doble check y filtro «Todos»

- **Médicos en la tanda:** `Turnos.tsx` armaba el selector con `GET /usuarios`
  (`usuarios.ver`) y `GET /especialidades` (`profesionales.ver`), permisos que
  RECEPCIONISTA no tiene: el formulario abría pero el listado de médicos llegaba
  vacío. Se agregó `GET /turnos/catalogo-tanda?hospitalId=…` en el módulo
  `turno`, gateado con **`turnos.programar`**, que devuelve:
  - médicos activos del hospital con rol `MEDICO` (vía `usuario_rol`), con
    `idPersona`, nombre, apellido y `especialidadIds`;
  - especialidades activas (`fecha_baja IS NULL`).

  El cliente lo consume con `useCatalogoTanda` (`queryKey
['turnos-catalogo-tanda', hospitalId]`). No se ampliaron permisos ni se expuso
  la sección Profesionales/Usuarios a recepción.

- **Doble check al recepcionar:** el botón **Recepcionar** abre un `Modal` de
  confirmación con el paciente y el horario. Recién al confirmar se registra
  `en_espera`. Si el turno no tiene consultorio, después de la confirmación se
  abre el selector y la recepción ocurre al asignarlo. El modal muestra el error
  de la mutación y no cierra hasta que la operación termina bien.
- **Filtro de estados:** el default pasó de `'solicitado'` a `''` (**Todos los
  estados**) y la opción «Todos» quedó primera. Como el parámetro vacío se
  elimina de la URL, antes volvía a caer en `solicitado` y parecía que «Todos»
  no funcionaba. La query solo envía `estado` cuando hay valor.

### 16.3 Estudios: recarga de listados al iniciar sesión

- `AuthContext.signIn` limpia el cache de TanStack Query (`queryClient.clear()`)
  antes de pedir `GET /auth/me`, y `signOut` hace lo mismo. Así ninguna lista
  (por ejemplo «Mis estudios», que debe limitarse a los propios) puede
  reutilizar datos cacheados de otra cuenta o de una vista anterior. El cambio
  de vista activa ya descartaba las queries ajenas a `auth` en `VistaContext`;
  ahora el inicio de sesión cubre también el caso de relogin sin F5.

### 16.4 Pruebas y validación ejecutada

- `server`: `npm test` con **1286 tests OK** (68 archivos). Se agregó un caso
  que verifica que `GET /ia/rutas` no ofrece `paciente` con solo
  `pacientes.ver`, y se ajustaron los tests del asistente para declarar
  `permiso` en los formularios de prueba. Se alineó una aserción de
  `ia-redaccion` con el texto vigente del prompt.
- `server`: `npm run typecheck` y `npm run lint` sin errores.
- `client`: `npx tsc -b`, `npm run build` y `npm run lint` sin errores (solo los
  warnings preexistentes de Storybook).
- Smoke con la API y la UI:
  - **Recepción** (`recepcion1_castro`): `GET /turnos/catalogo-tanda` devuelve 3
    médicos y 5 especialidades; la pantalla **Turnos** abre la tanda con el
    selector de médicos completo.
  - **Recepción, filtros:** con fecha `2026-12-02` el default muestra el turno
    «Atendido»; al elegir «Solicitados» la lista queda vacía y al volver a
    «Todos los estados» reaparece.
  - **Recepción, doble check:** sobre un turno solicitado, **Recepcionar** abre
    el modal con paciente y horario; al confirmar el estado pasa a «En espera».
  - **FARMACEUTA** (`farmacia1_castro`): `GET /ia/rutas` devuelve solo
    `farmaco` y `lote`; el chat saluda «Hola Bruno!», sugiere «Nuevo fármaco» y
    no menciona «Nuevo paciente».
  - **Enter/Shift+Enter:** `Enter` envía la consulta; `Shift+Enter` deja el
    salto de línea sin enviar.
  - **Respuestas:** la respuesta del asistente no muestra URLs ni enlaces
    inline; solo aparecen los botones de acceso («Ir a Turnos», «Ir a
    Recepción»).
  - **Carga guiada:** «Quiero cargar un fármaco» → **Cargar Nuevo fármaco**
    navega a Farmacia, abre el modal de alta y el chat avisa «Para cargar Nuevo
    fármaco necesito: Nombre comercial, GTIN (14 dígitos)» sin enviar otra
    consulta.

## 17. Addendum — Contraindicaciones y agenda personal del médico

**Estado:** implementado en `client` y `server`. Sin dependencias nuevas ni
migraciones de base de datos.

### 17.1 Contraindicaciones: pareja simétrica y formulario de asociación

- **Verificación previa:** el buscador y el selector del panel funcionaban en la
  build desplegada (se probó escribir, paginar y elegir tanto la condición como
  el fármaco base). El comportamiento inesperado estaba en el **par fármaco ×
  fármaco**: la relación se leía en un solo sentido. Por ejemplo, el seed tenía
  `Acido acetilsalicilico 100 mg → Ibuprofeno 400 mg`, pero al abrir Ibuprofeno
  como base no aparecía el ácido acetilsalicílico; además `Losartan 50 mg` e
  `Ibuprofeno 400 mg` estaban cargados en ambos sentidos.
- **Lectura simétrica:** `leerContraindicaciones` resuelve el «otro» fármaco
  uniendo `contraindicado_con` por cualquiera de sus dos columnas y deduplica
  las parejas históricas que pudieran estar guardadas en ambos sentidos. La
  ficha de un fármaco muestra ahora la misma pareja desde cualquiera de los dos
  lados.
- **Alta canónica y sin duplicados:** el service ordena los dos UUID antes de
  insertar (siempre el menor primero) y consulta
  `existeContraindicadoCon` en ambos sentidos antes de escribir. Agregar
  `B → A` cuando ya existe `A → B` devuelve **409 `ASIGNACION_DUPLICADA`** en
  lugar de crear una segunda fila. La baja lógica también busca la pareja en
  ambos sentidos, así que se puede quitar desde cualquiera de las dos fichas.
- **Formulario de asociación más claro:** el modal se reorganizó en tarjetas
  separadas para **condición/base**, **vinculados** y **alta**. Las tabs tienen
  fondo, borde y estado seleccionado visible; la condición y el fármaco base se
  muestran como contexto de la tarjeta de alta. En cada listado se elige un
  fármaco con un check explícito y recién entonces se habilita
  **Agregar a la condición** / **Asociar como relacionado**, con el nombre
  seleccionado a la vista. Al cambiar de condición, de base o de búsqueda se
  descarta la selección anterior para no asociar un fármaco a la condición
  equivocada.
- **Buscador:** el placeholder ahora aclara que busca por nombre, GTIN o
  laboratorio, y la búsqueda se conserva por cada selector (condición, base y
  relacionado). La paginación sigue siendo local a cada lista.

### 17.2 Mi agenda: calendario personal del médico

- **Nueva vista `Mi agenda`** (`/dashboard/mi-agenda`) para la vista activa
  `MEDICO`, con `turnos.ver` y el mismo alcance propio que ya aplica el server:
  `GET /turnos` con `idPersona` de la sesión y `turnos.ver` sin
  `turnos.ver_todos` devuelve únicamente los turnos donde el profesional es el
  actor.
- **Contenido:** resumen de turnos del rango, pacientes asignados, turnos por
  recepcionar/en espera y horarios disponibles; rango de 14 días con navegación
  semanal, fechas editables y selector de hospital del contexto activo. La
  agenda se refresca cada 60 segundos.
- **Quién atender y qué está libre:** el calendario muestra el **paciente y su
  DNI** en los turnos tomados, además del estado y el consultorio. Los turnos
  `disponible` siguen mostrando su chip de estado, de modo que se distingue de
  un vistazo qué horarios se pueden ocupar.
- **Reutilización:** `TurnosCalendar` incorpora las props `puedeSeleccionar` y
  `mostrarPaciente`. La agenda del médico oculta los checkboxes y las acciones
  de gestión (consultorio/asignación), mientras que las vistas de administración
  y recepción conservan su comportamiento y ahora también muestran el paciente
  cuando el turno está tomado.
- **Navegación:** el sidebar suma **Mi agenda** en el grupo Turnos solo para
  `MEDICO`; la ruta se protege con `RequirePermiso` (`turnos.ver` + rol
  `MEDICO`). No se habilitó programación de tandas ni edición de consultorios
  para el médico.

### 17.3 Agrupación de la navegación de turnos

- Todas las vistas del ciclo del turno quedaron juntas en el grupo **Turnos**
  del sidebar, sin cambiar rutas, permisos ni guards:
  - **Mi agenda** (MEDICO), **Turnos** (administración/recepción) y
    **Recepción** ya estaban en el grupo.
  - **Sala de espera** pasó de Clínica a Turnos: la atención clínica empieza
    con el turno recepcionado.
  - **Solicitar turno** y **Mis turnos** pasaron de Mi salud a Turnos. Mi salud
    queda con estudios, recetas e historial.
- Solo se movieron los items dentro de `NAV_GROUPS`; el Dashboard de accesos y
  el sidebar consumen la misma estructura, así que ambos reflejan el nuevo
  agrupamiento.
- Verificado en navegador: con `MEDICO` el grupo Turnos muestra **Mi agenda** y
  **Sala de espera**; con `PACIENTE` muestra **Solicitar turno** y
  **Mis turnos**, y Mi salud conserva **Mis estudios**, **Mis recetas** y
  **Mi historial**.

### 17.4 Pruebas y validación ejecutada

- `server`: `npm run typecheck` sin errores y **1289 tests OK** (68 archivos).
  Se agregaron casos para el alta canónica del par, para rechazar una pareja
  ya cargada en sentido inverso y para verificar en el SQL real que la lectura
  busca la pareja en ambas columnas de `contraindicado_con`.
- `client`: `npx tsc -b`, `npm run build` y `npm run lint` sin errores (solo los
  warnings preexistentes de Storybook).
- API: con `HOSPITAL_ADMIN`, `POST /farmacos/:id/contraindicados` sobre una
  pareja existente en sentido inverso devuelve **409** con
  `ASIGNACION_DUPLICADA`.
- UI de contraindicaciones: se verificó el selector de condición, el buscador,
  la selección con check, el alta y la baja de un fármaco en Asma, y que
  Ibuprofeno muestra como relacionado al ácido acetilsalicílico aunque el seed
  lo tenga guardado en el sentido contrario.
- UI de agenda: con `medico1_castro` (Diego Ramírez) el sidebar muestra **Mi
  agenda**; en el rango 9–15/11/2026 aparece el turno atendido de las 10:00 con
  «Paciente: Ponce, Sofía · DNI 34000002» y el resumen cuenta 1 turno, 1
  paciente y 0 horarios disponibles; en la semana siguiente se listan los
  horarios `disponible` del profesional.
- Imágenes `client` y `server` reconstruidas y desplegadas con
  `docker compose up --build -d`.

## 18. Turnos: ausencias, cancelación médica e historial de pacientes

### 18.1 Visitas sembradas para todos los pacientes

- El seed de actividad cubría a los 20 pacientes de `PACIENTES_SEED`, pero la
  cuenta global del portal (**Ana Destéfano**, DNI `90000192`) se siembra desde
  `USUARIOS_SEED` y arrancaba sin historial. Se agregó su escenario a
  `ACTIVIDAD_PACIENTES_SEED` con **dos visitas en el Castro**:
  - **Clínica médica** (`medico1_castro`, consultorio 1, 21/09/2026):
    hipertensión arterial, inicio de losartán, laboratorio con perfil lipídico
    y función renal.
  - **Cardiología** (`medico2_castro`, consultorio 2, 16/11/2026): control de
    hipertensión, electrocardiograma sin hipertrofia.
- Las recetas y los estudios quedan con diagnóstico, observaciones y
  vencimientos coherentes con la especialidad. El seed sigue siendo idempotente:
  la persona ya existe por `numero_documento`, así que solo se agregan turnos,
  estados, visitas, receta y estudios que falten.
- **No** se duplicó a Ana en `PACIENTES_SEED`: los tests de ese catálogo exigen
  que sus documentos y emails no choquen con `USUARIOS_SEED`. El test de
  actividad ahora considera pacientes válidos tanto a `PACIENTES_SEED` como a
  los usuarios con rol `PACIENTE`.
- **Cobertura completa:** los otros 20 pacientes ya tenían su escenario (17 con
  una visita y 3 con dos), así que el seed deja a **todos** los pacientes con
  **1–2 turnos visitados** (25 visitas), no solo a la cuenta global. Se agregó un
  test que recorre el universo de pacientes y falla si alguno queda sin visita o
  acumula más de dos, para que el dato no se pierda al editar escenarios.
- Verificación: `npm run db:seed` informó `2 turnos, 2 visitas, 1 receta,
2 estudios, 2 adjuntos nuevos`; la base ya muestra ambas visitas de Ana con
  sus diagnósticos.

### 18.2 Estado `ausente` y control de ausencias en Recepción

- **Nuevo estado terminal `ausente`** en `estado_turno_enum` (migración
  `0019_estado_ausente.sql`, `ALTER TYPE ... ADD VALUE`, sin recrear el tipo).
  Se distingue de `cancelado`: la ausencia mide que el paciente no llegó, la
  cancelación es una decisión explícita.
- **Regla:** solo pasan a `ausente` los turnos que siguen `solicitado` y ya
  superaron `horaInicio + minutosTolerancia` del hospital. Los `en_espera` no se
  tocan: ya fueron recepcionados y pertenecen a la sala de espera del médico.
- **Endpoint masivo** `POST /turnos/ausentes` con `{ hospitalId, fecha }` y
  permiso `turnos.recepcionar`. El service lista los `solicitado` del día,
  filtra por `superaTolerancia` y delega el cierre al repositorio, que dentro de
  una transacción bloquea cada turno y revalida el estado vigente antes de
  insertar `ausente`. Dos recepcionistas apretando el control a la vez no
  duplican estados, y una segunda llamada devuelve `actualizados: []`.
- **UI de Recepción:** cuando hay turnos vencidos aparece un aviso ámbar con la
  cantidad y el botón **Marcar ausentes**. El conteo usa una consulta aparte
  (`estado: solicitado` de la fecha) para no depender del filtro visible de la
  tabla. La confirmación lista los turnos afectados y, al terminar, invalida
  todos los listados de turnos. El filtro de estado suma **Ausentes** y el chip
  usa un color propio (naranja), distinto del rojo de cancelado.
- No se agregó un cron: la acción es explícita y queda registrada con el usuario
  del actor.

### 18.3 Cancelación desde la Sala de espera del médico

- La tabla de sala de espera incorpora **Cancelar turno** para los turnos
  `en_espera`, con confirmación destructiva (`danger-soft`). Cubre los dos casos
  pedidos: el paciente no se presentó o no está en la sala.
- La acción usa `POST /turnos/:id/estados` con `estado: 'cancelado'` y el
  permiso existente `turnos.cancelar` (el `MEDICO` ya lo tenía). La transición
  `en_espera → cancelado` ya estaba en la máquina de estados.
- Al cancelar, el turno desaparece de la cola y el listado se refresca; el modal
  permanece abierto si el server rechaza la transición.
- Los turnos `en_atencion` no muestran el botón: su única salida sigue siendo
  finalizar como `atendido`.

### 18.4 Pruebas y validación ejecutada

- `server`: `npm run typecheck`, `npm run lint` y **1297 tests OK** (68
  archivos). Se agregaron tests del service (solo vence lo que supera la
  tolerancia, sin escrituras si no hay vencidos), de la ruta (permiso
  `turnos.recepcionar` y validación de `fecha`), de la migración `0019` y del
  seed de actividad (1–2 visitas por paciente, con diagnóstico y observación).
- `client`: `npx tsc -b`, `npm run build` y `npm run lint` sin errores (solo los
  warnings preexistentes de Storybook).
- API: con `recepcion1_castro`, `POST /turnos/ausentes` marcó un turno
  `solicitado` vencido y una segunda llamada devolvió `actualizados: []`.
- UI de Recepción: con fecha 02/12/2026 apareció el aviso de 1 turno fuera de
  tolerancia; la confirmación lo cerró como **Ausente** y el aviso desapareció.
- UI de Sala de espera: con `medico1_castro` se canceló un turno `en_espera`
  desde el modal; el toast confirmó el cambio y la cola quedó vacía.
- Imágenes `client` y `server` reconstruidas y desplegadas con
  `docker compose up --build -d`.
