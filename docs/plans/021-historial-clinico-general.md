# Plan 021 — Historial clínico general del paciente

**Estado:** implementado. Verificado con typecheck, lint, tests y build.

**Depende de:**

- `docs/plans/014-turnos-recepcion.md`: gate de historial por recepción.
- `docs/plans/018-estudios-paciente-condiciones-auditoria.md`: estudios,
  condiciones y regla de “solo estudios aceptados”.
- `docs/plans/020-recetas-paciente-estados.md`: recetas, retiros y cambios de
  estado.

**Relacionado con:** la futura vista de **Atención de Visita por un Médico**.

## Objetivo

Ofrecer una vista única de **historial clínico general de un paciente** que
reúna, en cajas separadas:

1. **Datos personales**.
2. **Turnos y sus visitas**.
3. **Condiciones y sus estudios**.
4. **Recetas y retiros**.

La vista debe poder imprimirse como PDF mediante una **vista previa** previa, y
debe poder reutilizarse desde la futura pantalla de atención médica.

## Decisiones cerradas

| Tema                       | Decisión                                                                                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alcance de los datos       | El historial muestra información de **todos los hospitales**, no solo del hospital activo.                                                              |
| Acceso del staff clínico   | Se mantiene el gate de recepción: `historial.ver` + turno vigente del paciente `en_espera`, `en_atencion` o `atendido` en el hospital activo.           |
| Acceso administrativo      | `HOSPITAL_ADMIN` y `SUPER_ADMIN` quedan **exentos del gate** de recepción.                                                                              |
| Portal del paciente        | Se agrega **“Mi historial”** para que el paciente vea siempre su propio historial, sin hospital activo ni turno vigente.                                |
| Vista clínica vs. completa | Paciente, médico y enfermero ven **solo visitas registradas y estudios aceptados**. Los administradores pueden alternar entre vista clínica y completa. |
| Filtros                    | La restricción se aplica en el **server**. Nunca viajan al cliente datos que el rol no puede ver.                                                       |
| Impresión                  | Vista previa con encabezado institucional, las cuatro secciones y checkboxes para incluir/excluir secciones. Luego `window.print()`.                    |
| Dependencias               | Sin dependencias nuevas.                                                                                                                                |
| Base de datos              | Sin migración de esquema. Solo cambia el seed de permisos.                                                                                              |

## Actores, rutas y permisos

| Actor            | Ruta                                        | Permiso            | Gate | Alcance                          |
| ---------------- | ------------------------------------------- | ------------------ | ---- | -------------------------------- |
| `PACIENTE`       | `/dashboard/mi-historial`                   | `historial.propio` | No   | Clínico, solo su propia persona. |
| `MEDICO`         | `/dashboard/pacientes/:idPersona/historial` | `historial.ver`    | Sí   | Clínico.                         |
| `ENFERMERO`      | `/dashboard/pacientes/:idPersona/historial` | `historial.ver`    | Sí   | Clínico.                         |
| `HOSPITAL_ADMIN` | `/dashboard/pacientes/:idPersona/historial` | `historial.ver`    | No   | Clínico o completo.              |
| `SUPER_ADMIN`    | `/dashboard/pacientes/:idPersona/historial` | `historial.ver`    | No   | Clínico o completo.              |

### Cambios de permisos

- Agregar al catálogo `historial.propio`:
  “Ver el propio historial clínico general.”
- Asignar `historial.propio` a `PACIENTE`.
- Asignar `historial.ver` a `HOSPITAL_ADMIN` (hoy no lo tiene).
- Actualizar la descripción de `historial.ver` para reflejar que incluye datos
  personales, turnos/visitas, condiciones/estudios y recetas/retiros.
- No se agrega `historial.ver` a `RECEPCIONISTA` ni a `AUDITOR`.

`historial.ver` pasa a ser el permiso que habilita **todo** el historial, incluida
la lectura de recetas y retiros dentro de esta vista. Es intencional: el historial
es una unidad clínica y no se fragmenta por permiso de cada sección.

### Seed

El catálogo de permisos es autoritativo en `server/src/db/seeds/permisos.ts`.
Actualizar `PERMISOS_SEED` y `ASIGNACIONES_ROL_SEED`, y correr:

```bash
cd server
npm run db:seed
```

Para que un cambio de descripción se propague en bases existentes, ajustar
`seedPermisos` para hacer `onConflictDoUpdate` de `descripcion` (hoy solo inserta
si falta). No hace falta una migración.

## API

### `GET /pacientes/:idPersona/historial`

Historial para staff clínico y administrativo.

**Query:**

```ts
{
  hospitalId?: string; // uuid; opcional
  alcance?: 'clinico' | 'completo'; // default: 'clinico'
}
```

`hospitalId` deja de ser obligatorio en el schema. El middleware lo resuelve si
viene; si no, usa el hospital de la vista activa:

- `MEDICO` / `ENFERMERO`: el service exige un hospital activo y aplica el gate.
- `HOSPITAL_ADMIN` / `SUPER_ADMIN`: no necesitan hospital para consultar, porque
  los datos son globales.

**Reglas del service:**

1. El actor debe tener rol habilitado y `historial.ver` (lo exige la ruta).
2. Si el actor es `MEDICO` o `ENFERMERO`:
   - requiere `actor.idHospitalActivo`;
   - debe existir un turno vigente del paciente ya recepcionado en ese hospital;
   - si no, `403 HISTORIAL_NO_HABILITADO`.
3. Si el actor es `HOSPITAL_ADMIN` o `SUPER_ADMIN`: no se aplica gate.
4. `alcance=completo` solo se acepta para administradores. Para el resto:
   `403 ALCANCE_NO_PERMITIDO`.
5. Si la persona no existe o no es paciente activo:
   `404 PACIENTE_NO_ENCONTRADO`.
6. El paciente del historial sale siempre del path `idPersona`, nunca de un
   query enviado por el cliente.

**Respuesta:** `HistorialPaciente` (ver contrato abajo).

### `GET /historial/mio`

Historial del propio paciente.

- Exige `historial.propio` y vista activa `PACIENTE`.
- No pide `hospitalId`.
- No aplica gate de recepción.
- El paciente se obtiene de `actor.idPersona`; si es `null`:
  `403 PACIENTE_SIN_FICHA`.
- Siempre devuelve `alcance: 'clinico'`.
- Ignora cualquier `idPersona` o `hospitalId` enviado por query.

### Contrato TypeScript (API)

Fechas en ISO 8601 (`string`) en la respuesta HTTP.

```ts
export type AlcanceHistorial = "clinico" | "completo";

export type DatosPersonalesHistorial = {
  idPersona: string;
  nombre: string;
  apellido: string;
  numeroDocumento: number;
  fechaNacimiento: string | null;
  sexo: "Masculino" | "Femenino" | "Otro";
  telefono: string | null;
  email: string | null;
  domicilio: string | null;
  obraSocial: string | null;
  fechaAltaPaciente: string;
};

export type MedicoHistorial = {
  nombre: string;
  apellido: string;
  numeroMatricula: string | null;
};

export type HospitalHistorial = {
  id: string;
  nombre: string;
};

export type VisitaHistorial = {
  id: string;
  fechaAlta: string;
  numeroEstadoTurno: number;
  diagnostico: string | null;
  observacion: string | null;
};

export type TurnoHistorial = {
  id: string;
  fecha: string; // AAAA-MM-DD
  horaInicio: string;
  horaFin: string;
  estado: EstadoTurno | null;
  hospital: HospitalHistorial;
  medico: MedicoHistorial;
  especialidadNombre: string;
  consultorioNumero: number | null;
  visitas: VisitaHistorial[];
};

export type CondicionHistorial = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
  /** Solo estudios con estado vigente `aceptado`. */
  estudios: Array<{
    id: string;
    descripcion: string;
    fechaEstudio: string | null;
  }>;
};

export type EstudioHistorial = {
  id: string;
  descripcion: string;
  fechaEstudio: string | null;
  observaciones: string | null;
  fechaAlta: string;
  estado: EstadoEstudio | null;
  cantidadAdjuntos: number;
  hospitalNombre: string | null;
  condiciones: Array<{
    id: string;
    nombre: string;
    tipo: string | null;
  }>;
};

export type RetiroHistorial = {
  id: string;
  cantidad: number;
  fechaRetiro: string;
  fechaAlta: string;
  observacion: string | null;
  lote: {
    id: string;
    fechaVencimiento: string | null;
  } | null;
};

export type RecetaHistorial = {
  id: string;
  fechaAlta: string;
  fechaVencimiento: string | null;
  dosis: string | null;
  unidades: number | null;
  unidadesRetiradas: number;
  unidadesPendientes: number | null;
  descripcion: string | null;
  estado: EstadoReceta | null;
  ultimoCambioEstado: {
    fecha: string;
    usuarioNombre: string | null;
    usuarioApellido: string | null;
  } | null;
  hospital: HospitalHistorial;
  medico: MedicoHistorial;
  farmaco: {
    id: string;
    nombreComercial: string;
    descripcion: string | null;
    presentacion: string | null;
    cantidad: number | null;
    unidad: string | null;
  };
  retiros: RetiroHistorial[];
};

export type HistorialPaciente = {
  alcance: AlcanceHistorial;
  paciente: DatosPersonalesHistorial;
  turnos: TurnoHistorial[];
  condiciones: CondicionHistorial[];
  estudios: EstudioHistorial[];
  recetas: RecetaHistorial[];
};
```

## Reglas de contenido por alcance

### Alcance `clinico` (paciente, médico, enfermero)

- **Turnos:** solo turnos que tienen al menos una visita registrada.
- **Estudios:** solo estudios cuyo estado vigente es `aceptado`.
- **Condiciones:** solo condiciones respaldadas por un estudio aceptado.
- **Recetas y retiros:** todas las recetas activas del paciente y sus retiros
  vigentes, de todos los hospitales.
- **Datos personales:** siempre.

### Alcance `completo` (solo administradores)

- **Turnos:** todos los turnos del paciente con su estado vigente, incluidos
  `solicitado`, `en_espera`, `en_atencion`, `atendido` y `cancelado`. Los turnos
  sin visita se muestran como “Sin visita registrada”.
- **Estudios:** todos, incluidos `pendiente`, `en_revision`, `aceptado` y
  `rechazado`.
- **Condiciones:** se mantiene la regla de negocio: solo condiciones respaldadas
  por estudios aceptados, aunque la lista de estudios muestre también los no
  aceptados.
- **Recetas y retiros:** todas.
- **Datos personales:** siempre.

## Server

### Archivos a modificar

| Archivo                                                  | Cambio                                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `server/src/modules/historial/historial.repository.ts`   | Ampliar tipos y consultas: paciente, turnos/visitas, estudios/condiciones, recetas/retiros. |
| `server/src/modules/historial/historial.service.ts`      | Agregar `alcance`, regla de gate por rol y `obtenerPropio`.                                 |
| `server/src/modules/historial/historial.controller.ts`   | Leer `alcance` del query y agregar `obtenerPropio`.                                         |
| `server/src/modules/historial/historial.schemas.ts`      | `hospitalId` opcional y `alcance` con default `clinico`.                                    |
| `server/src/modules/historial/historial.routes.ts`       | Nueva ruta `/historial/mio`; pasar el middleware propio.                                    |
| `server/src/modules/historial/historial.dependencies.ts` | Agregar `historialPropioRequireActor`; `hospitalIdOpcional: true` para el staff.            |
| `server/src/app.ts`                                      | Inyectar el nuevo middleware en `createHistorialRouter`.                                    |
| `server/src/db/seeds/permisos.ts`                        | Nuevo permiso `historial.propio`; `historial.ver` para `HOSPITAL_ADMIN`.                    |
| `server/src/db/seed.ts`                                  | Propagar descripción de permisos existentes si se actualiza el catálogo.                    |

### Repositorio

Firma objetivo:

```ts
export type AlcanceHistorial = "clinico" | "completo";

export interface HistorialRepository {
  tieneTurnoHabilitante(
    idPersona: string,
    idHospital: string,
  ): Promise<boolean>;
  obtener(
    idPersona: string,
    alcance: AlcanceHistorial,
  ): Promise<HistorialPaciente>;
}
```

Consultas:

1. **Paciente:** `persona` + `paciente`, filtrando paciente activo.
2. **Turnos:** turnos donde exista un `estado_turno` activo con
   `id_paciente = idPersona`; join a hospital, médico (alias de `persona`),
   `medico`, especialidad y consultorio. Estado vigente con subquery al mayor
   `numero` activo. En alcance clínico se descartan los que no tienen visitas.
3. **Visitas:** consulta existente de `visita` + `turno` + médico + especialidad,
   agrupada por `idTurno` en memoria.
4. **Estudios:** join a hospital y conteo de adjuntos activos. Estado vigente con
   subquery. En alcance clínico, filtrar `estado = 'aceptado'`.
5. **Condiciones:** `estudio_condicion` + `estudio` + `condicion`, solo estudios
   activos con estado vigente `aceptado`; agrupar por condición y adjuntar los
   estudios que la respaldan.
6. **Recetas:** join a hospital, médico, fármaco y paciente. Estado vigente y
   último cambio (fecha + autor) desde `estado_receta`.
7. **Retiros:** retiros activos de las recetas del paciente, con lote y
   vencimiento. Sumar `unidadesRetiradas` y calcular `unidadesPendientes`.

Orden:

- Turnos: fecha y hora descendente; visitas dentro del turno en orden ascendente.
- Estudios y recetas: `fecha_alta` descendente.
- Retiros: `fecha_retiro` descendente.
- Condiciones: nombre ascendente.

### Service

```ts
export interface HistorialService {
  obtener(
    actor: ActorHospital,
    idPersona: string,
    alcance: AlcanceHistorial,
  ): Promise<HistorialPaciente>;
  obtenerPropio(actor: ActorHospital): Promise<HistorialPaciente>;
}
```

Reglas:

- `esAdmin = actor.roles` incluye `HOSPITAL_ADMIN` o `SUPER_ADMIN` (rol activo).
- Si `alcance === 'completo'` y no es admin → `403 ALCANCE_NO_PERMITIDO`.
- Si no es admin:
  - exigir `actor.idHospitalActivo`;
  - ejecutar `tieneTurnoHabilitante` con ese hospital;
  - si no hay turno → `403 HISTORIAL_NO_HABILITADO`.
- `obtenerPropio`: exigir `actor.idPersona`; llamar a `obtener(idPersona,
'clinico')` sin gate.

### Rutas

```ts
router.get(
  "/historial/mio",
  authenticate,
  historialPropioRequireActor,
  requirePermiso(["historial.propio"]),
  controller.obtenerPropio,
);

router.get(
  "/pacientes/:idPersona/historial",
  authenticate,
  validateParams(historialParamsSchema),
  validateQuery(historialQuerySchema),
  historialRequireActor,
  requirePermiso(["historial.ver"]),
  controller.obtener,
);
```

`historialRequireActor` conserva los roles actuales y suma
`hospitalIdOpcional: true`. El service sigue siendo la autoridad del gate y del
alcance.

## Client

### Archivos nuevos

| Archivo                                                      | Responsabilidad                                                |
| ------------------------------------------------------------ | -------------------------------------------------------------- |
| `client/src/types/historial.ts`                              | Tipos del contrato, estados y `AlcanceHistorial`.              |
| `client/src/services/historial.service.ts`                   | `obtenerHistorial(idPersona, query)` y `obtenerMiHistorial()`. |
| `client/src/hooks/useHistorial.ts`                           | Queries de TanStack Query para staff y paciente.               |
| `client/src/pages/dashboard/HistorialPaciente.tsx`           | Página de staff con selector de alcance para admins.           |
| `client/src/pages/dashboard/MiHistorial.tsx`                 | Página del paciente.                                           |
| `client/src/components/historial/HistorialBox.tsx`           | Caja reutilizable con título, icono y contenido.               |
| `client/src/components/historial/DatosPersonalesBox.tsx`     | Datos personales y obra social.                                |
| `client/src/components/historial/TurnosVisitasBox.tsx`       | Turnos con sus visitas.                                        |
| `client/src/components/historial/EstudiosCondicionesBox.tsx` | Condiciones con estudios de respaldo y listado de estudios.    |
| `client/src/components/historial/RecetasRetirosBox.tsx`      | Recetas con estado y retiros.                                  |
| `client/src/components/historial/HistorialClinico.tsx`       | Composición de las cuatro cajas; recibe datos y acciones.      |
| `client/src/components/historial/HistorialPreview.tsx`       | Vista previa imprimible con secciones elegibles.               |
| `client/src/components/historial/secciones.ts`               | Metadatos de secciones (id, label, icono).                     |
| `client/src/stories/fixtures/historial.ts`                   | Fixtures clínico y completo.                                   |
| `client/src/stories/HistorialClinico.stories.tsx`            | Stories de la vista y estados vacíos.                          |
| `client/src/stories/HistorialPreview.stories.tsx`            | Story de la vista previa.                                      |

### Archivos a modificar

| Archivo                                                      | Cambio                                                                                          |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `client/src/routes/AppRoutes.tsx`                            | Rutas `/dashboard/mi-historial` y `/dashboard/pacientes/:idPersona/historial` con sus permisos. |
| `client/src/lib/dashboard-nav.ts`                            | Item “Mi historial” para `PACIENTE` con `historial.propio`.                                     |
| `client/src/pages/dashboard/Pacientes.tsx`                   | Pasar `onVerHistorial` a la ficha si el usuario tiene `historial.ver`.                          |
| `client/src/components/pacientes/PacienteFichaModal.tsx`     | Botón “Historial clínico”.                                                                      |
| `client/src/lib/formatos.ts` o `client/src/lib/historial.ts` | Helper de edad / nombre completo si hace falta.                                                 |
| `client/src/components/dashboard/DashboardLayout.tsx`        | Sin cambios: ya oculta nav/header con `print:hidden` y quita padding en impresión.              |

### Rutas

```tsx
<Route element={<RequirePermiso permiso="historial.propio" />}>
  <Route path="mi-historial" element={<MiHistorial />} />
</Route>

<Route element={<RequirePermiso permiso="historial.ver" />}>
  <Route
    path="pacientes/:idPersona/historial"
    element={<HistorialPaciente />}
  />
</Route>
```

### Página de staff

- Header: nombre y apellido del paciente, DNI, edad y obra social.
- Botón “Volver a pacientes”.
- Botón “Imprimir / PDF” que abre la vista previa.
- Para `HOSPITAL_ADMIN` y `SUPER_ADMIN`, selector segmentado:
  - **Vista clínica** (default): turnos con visita y estudios aceptados.
  - **Vista completa**: todos los turnos y todos los estudios.
- El selector actualiza el query param `alcance`; el hook vuelve a consultar.
- Para `MEDICO` y `ENFERMERO` no se muestra el selector.
- Se usa `AsyncState` para carga, error y vacío.

### Página del paciente

- Misma composición de cajas, sin selector de alcance.
- Header “Mi historial clínico”.
- Botón “Imprimir / PDF”.
- Sin datos de staff ni controles administrativos.

### Diseño de las cajas

Todas las secciones usan el mismo contenedor visual:

```tsx
<section className="rounded-xl border border-border bg-pure-white p-4 shadow-sm sm:p-6">
  <header className="mb-4 flex items-center gap-2">
    <Icono className="size-5 text-primary" aria-hidden="true" />
    <div>
      <h2 className="text-base font-semibold">Título</h2>
      <p className="text-sm text-primary-dark/60">Descripción breve.</p>
    </div>
  </header>
  {children}
</section>
```

Contenido:

- **Datos personales:** grilla de dos o cuatro columnas con documento, fecha de
  nacimiento, edad, sexo, teléfono, email, domicilio, obra social y “Paciente
  desde”.
- **Turnos y visitas:** una tarjeta por turno con fecha, rango horario, hospital,
  médico, especialidad, consultorio, chip de estado y, debajo, cada visita con
  diagnóstico y observación. Estado vacío: “Sin visitas registradas.”
- **Condiciones y estudios:**
  - lista de condiciones con tipo, descripción y estudios que las respaldan;
  - listado de estudios con fecha, descripción, hospital, estado, cantidad de
    adjuntos y condiciones;
  - estado vacío: “Sin condiciones ni estudios registrados.”
- **Recetas y retiros:**
  - tarjeta por receta con fármaco, presentación, dosis, unidades, estado,
    hospital, médico, vencimiento y último cambio de estado;
  - debajo, retiros con fecha, cantidad, lote, vencimiento y observación;
  - estado vacío: “Sin recetas registradas.”

Usar chips y helpers existentes:

- `ETIQUETAS_ESTADO_TURNO` / `etiquetaEstadoTurno` de `lib/turnos`.
- `ETIQUETAS_ESTADO_ESTUDIO` / `estiloEstadoEstudio` de `lib/estudios`.
- `ETIQUETAS_ESTADO_RECETA` de `types/receta`.
- `formatearFechaISO`, `formatearFechaHora`, `formatearFechaCorta`,
  `rangoHorario`.

### Componente reutilizable para Atención de Visita

`HistorialClinico` debe ser presentacional:

```tsx
type Props = {
  historial: HistorialPaciente;
  alcance: AlcanceHistorial;
  onAlcanceChange?: (alcance: AlcanceHistorial) => void;
  puedeCambiarAlcance?: boolean;
  onImprimir?: () => void;
  onVolver?: () => void;
};
```

Así la futura pantalla de Atención de Visita puede renderizarlo embebido o
navegar a la ruta standalone. El gate ya se cumple cuando el turno está
`en_atencion`.

## Impresión / PDF

Implementación sin dependencias nuevas:

1. El botón “Imprimir / PDF” cambia la página a modo `impresion`.
2. `HistorialPreview` muestra:
   - encabezado con el logo de Curita (`Logo`), título “Historial clínico”;
   - nombre completo, DNI, fecha de nacimiento, edad y obra social;
   - fecha y hora de generación;
   - alcance (“Vista clínica” o “Vista completa”) cuando corresponda.
3. Checkboxes para incluir/excluir:
   - Datos personales.
   - Turnos y visitas.
   - Condiciones y estudios.
   - Recetas y retiros.
4. Las secciones no seleccionadas no se renderizan en la hoja.
5. La barra de acciones y los checkboxes llevan `print:hidden`.
6. La hoja usa `print:border-0`, `print:shadow-none`, `print:p-0` y
   `break-inside-avoid` en cada caja para evitar cortes feos.
7. “Imprimir” ejecuta `window.print()`. El navegador permite “Guardar como PDF”.
8. “Volver” regresa a la vista de historial sin perder los datos ya cargados.

No se usa una librería de PDF ni se genera un archivo en el server.

## Tests y verificación

### Server

- Actualizar `server/tests/historial-routes.test.ts`:
  - `GET /historial/mio` responde solo el historial propio.
  - `historial.propio` faltante → 403.
  - Paciente sin persona → 403.
  - Staff sin `hospitalId` sigue funcionando si la vista tiene hospital.
  - Admin sin `hospitalId` funciona.
  - `alcance=completo` como médico → 403.
  - `alcance=completo` como admin → 200.
- Agregar `server/tests/historial-service.test.ts` con repositorio falso:
  - médico sin turno → `HISTORIAL_NO_HABILITADO`;
  - médico con turno → alcance clínico;
  - admin → sin gate y alcance completo permitido;
  - paciente → solo su `idPersona`.
- Ajustar los mocks de `createApp` por el nuevo middleware.

### Client

- `npm run typecheck`
- `npm run lint`
- `npm run build`
- `npm run build-storybook`

### Manual

- Paciente: `paciente2@curita.com` o `paciente@curita.com` /
  `CuritaDemo1234`.
  - Abrir “Mi historial”, verificar recetas/retiros, turnos con visita y
    estudios aceptados.
  - Verificar que no aparezcan estudios pendientes/rechazados.
  - Imprimir y comprobar que las secciones excluidas no salen.
- Médico: `medico@curita.com` / `CuritaDemo1234`.
  - Abrir desde la ficha del paciente con turno recepcionado.
  - Sin turno, el acceso debe responder 403.
  - No debe ver el selector de alcance.
- Admin de hospital: `admin-hospital@curita.com` / `CuritaDemo1234`.
  - Abrir desde Pacientes sin turno vigente.
  - Alternar “Vista clínica” / “Vista completa”.
  - Verificar que la vista completa incluya turnos cancelados y estudios
    pendientes/rechazados.
- Super admin: `admin@curita.com` / `CuritaDemo1234`.
  - Misma validación que el admin de hospital, incluso sin hospital activo.

## Consideraciones y riesgos

- **Datos globales:** el historial cruza hospitales. Es una decisión explícita,
  pero `historial.ver` pasa a ser un permiso sensible. Revisar la matriz antes de
  asignarlo a más roles.
- **HOSPITAL_ADMIN y recetas:** el rol no tiene `recetas.ver`, pero al recibir
  `historial.ver` puede leer recetas y retiros dentro del historial. Es parte del
  alcance de esta feature, no un acceso al módulo de farmacia.
- **Volumen:** el endpoint no pagina. Para pacientes con mucha historia puede
  ser pesado. Si aparece el problema, se puede agregar paginación por sección en
  un plan posterior; la impresión necesita el conjunto completo.
- **Datos personales:** se muestran solo a quien ya puede ver el historial. El
  paciente ve su propia ficha.
- **Gate de recepción:** el médico necesita el turno en su hospital activo. La
  futura Atención de Visita ya lo garantiza.
- **Sin migración:** el historial se arma con tablas existentes. El único cambio
  de datos es el seed de permisos.

## Integración futura con Atención de Visita

La pantalla de atención médica podrá:

1. Navegar a `/dashboard/pacientes/:idPersona/historial` desde el turno en
   atención.
2. O renderizar `HistorialClinico` embebido, reutilizando `useHistorial`.

En ambos casos el gate se cumple porque el turno está `en_atencion` en el
hospital activo. No se requiere un endpoint nuevo para esa integración.

## Criterios de aceptación

- [ ] Un paciente ve su historial completo en `/dashboard/mi-historial`, sin
      hospital activo ni turno vigente.
- [ ] Un médico ve el historial solo con un turno recepcionado en su hospital.
- [ ] Un administrador ve el historial sin gate y puede alternar alcance.
- [ ] Los cuatro bloques aparecen en cajas separadas.
- [ ] La vista clínica excluye turnos sin visita y estudios no aceptados.
- [ ] La vista completa incluye todos los turnos y estudios.
- [ ] Recetas y retiros aparecen con su estado y datos de retiro.
- [ ] La vista previa permite elegir secciones y se imprime como PDF.
- [ ] No se agregaron dependencias nuevas.
- [ ] Pasan typecheck, lint, tests y build.
