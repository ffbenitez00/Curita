# Plan 022 — Atención médica y sala de espera virtual

**Estado:** implementado. Verificado con typecheck, lint, tests y build.

**Depende de:**

- `docs/plans/014-turnos-recepcion.md`: máquina de estados del turno y panel de
  recepción.
- `docs/plans/021-historial-clinico-general.md`: historial reutilizado dentro de
  la consulta.
- `docs/plans/020-recetas-paciente-estados.md`: recetas, estados, retiros y
  vencimientos.
- `docs/plans/018-estudios-paciente-condiciones-auditoria.md`: condiciones
  vigentes a partir de estudios aceptados.

## Objetivo

Completar el circuito clínico entre recepción y médico:

1. Al recepcionar un turno, el paciente aparece automáticamente en la **sala de
   espera virtual** del médico asignado.
2. El médico inicia la atención de forma explícita y secuencial.
3. Antes de comenzar puede revisar datos personales e historial clínico
   consolidado.
4. Durante la consulta carga diagnóstico, observaciones y recetas.
5. Al finalizar, confirma el cierre, se registra la visita y vuelve a la sala de
   espera para continuar con el siguiente paciente.

La vista de recepción deja de ejecutar acciones clínicas: solo recepciona,
asigna turnos y consulta información.

## Decisiones cerradas

| Tema                          | Decisión                                                                                                                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Alcance                       | Implementación completa en server y client, sin dependencias nuevas ni migraciones.                                                                                      |
| Sala de espera                | Turnos **propios del médico** en `en_espera` y `en_atencion`, del día y hospital activo. La atención en curso se muestra primero.                                       |
| Inicio de atención            | Solo el médico asignado al turno (`turno.id_persona = actor.id_persona`) puede iniciar. Se confirma en un modal con checkbox.                                            |
| Historial previo              | Se reutiliza `HistorialClinico` con el gate existente (`historial.ver` + turno vigente). No cambia el contrato del historial.                                            |
| Reporte de cierre             | Se usan los campos existentes de `visita`: `diagnostico` (máx. 255) y `observacion` (texto).                                                                            |
| Cierre sin datos              | Se agregan checks “Sin diagnóstico” y “Sin observaciones”. Bloquean el input y escriben un texto genérico. No se puede cerrar si ambos quedan genéricos.                 |
| Finalización                  | Obligatoria, con modal de confirmación y checkbox adicional. Registra `atendido` + `visita` en una transacción.                                                          |
| Concurrencia                  | `SELECT ... FOR UPDATE` sobre `turno` dentro de `finalizarAtencion`; se revalida el estado y el paciente en la misma transacción.                                         |
| Recetas                       | Se reutiliza `RecetaForm`, de a un fármaco por vez. Las recetas emitidas en la consulta se listan en la pantalla.                                                        |
| Alertas                       | Condiciones vigentes del paciente contraindicadas con el fármaco y recetas activas/no vencidas con interacción fármaco × fármaco. Se evalúan en ambas direcciones.        |
| Fuente de alertas             | El server concentra la regla; el cliente solo muestra las alertas. No se confía en filtros del cliente.                                                                  |
| Recepción                     | Se quitan “Llamar” y “Finalizar”. Queda recepcionar, asignar, ver historial de visitas y comprobante.                                                                     |
| Permisos                      | La sala y la atención exigen `turnos.atender`; las alertas exigen rol `MEDICO` + `recetas.emitir`.                                                                       |
| Navegación                    | Nueva vista “Sala de espera” en el grupo Operación y ruta de detalle `/dashboard/atencion/:idTurno`.                                                                    |
| Actualización en tiempo real  | TanStack Query refresca la sala y el detalle cada 15 segundos, además de invalidar al iniciar/finalizar.                                                                 |
| Post-finalización             | La pantalla navega automáticamente a la sala de espera del hospital activo.                                                                                              |

## Máquina de estados

```mermaid
stateDiagram-v2
  [*] --> disponible
  disponible --> solicitado: reserva / asignación
  solicitado --> en_espera: recepción
  en_espera --> en_atencion: médico inicia
  en_atencion --> atendido: médico finaliza + visita
  disponible --> cancelado
  solicitado --> cancelado
  en_espera --> cancelado
  atendido --> [*]
  cancelado --> [*]
```

El pasaje `en_espera -> en_atencion` y `en_atencion -> atendido` queda reservado
al médico asignado. Recepción no puede ejecutarlo.

## API

### `GET /turnos/sala-espera`

**Permisos:** `turnos.atender`. **Rol:** habilitado por `requireActor` para
atención.

**Query:**

```ts
{
  hospitalId: string; // uuid obligatorio
  fecha?: string;     // AAAA-MM-DD; default: hoy en GMT-3
}
```

**Respuesta:** `{ filas: TurnoListado[]; total: number }`.

**Reglas:**

1. El hospital sale del actor activo; el query solo lo valida.
2. El médico sale de `actor.idPersona`. Sin ficha de profesional:
   `403 MEDICO_SIN_FICHA`.
3. Se filtran los estados vigentes `en_espera` y `en_atencion`, por fecha y
   médico.
4. Orden: `en_atencion` primero y, dentro de cada grupo, hora de inicio e id.

### `POST /turnos/:id/estados`

Se amplía el body existente:

```ts
{
  hospitalId: string;
  estado: 'en_atencion' | 'atendido' | ...;
  idPaciente?: string | null;
  diagnostico?: string | null; // máx. 255
  observacion?: string | null; // máx. 2000
}
```

**Reglas nuevas:**

1. Para `en_atencion` y `atendido`, `actor.idPersona` debe coincidir con
   `turno.id_persona`; si no, `403 TURNO_NO_ASIGNADO`.
2. Para `atendido`, sigue siendo obligatorio un consultorio asignado.
3. Para `atendido`, al menos uno de `diagnostico` u `observacion` debe tener
   contenido real. Los textos genéricos `Sin diagnóstico` / `Sin observaciones`
   no cuentan si ambos están presentes:
   `400 REPORTE_REQUERIDO`.
4. La finalización delega en `repository.finalizarAtencion`, que dentro de una
   transacción:
   - bloquea el turno con `FOR UPDATE`;
   - revalida que el estado vigente sea `en_atencion` y tenga paciente;
   - inserta `estado_turno = atendido`;
   - inserta la `visita` con `numero_estado_turno` del nuevo estado;
   - devuelve el estado final.
5. Si la revalidación falla:
   - turno inexistente: `404 TURNO_NO_ENCONTRADO`;
   - sin paciente: `409 PACIENTE_REQUERIDO`;
   - estado ya no habilitado: `409 TURNO_NO_EN_ATENCION`.
6. `POST /turnos/:id/visitas` se mantiene por compatibilidad, pero rechaza
   duplicados si el turno ya tiene visita (`409 VISITA_YA_REGISTRADA`).

### `GET /recetas/alertas`

**Permisos:** rol `MEDICO` + `recetas.emitir`.

**Query:**

```ts
{
  hospitalId: string;
  idPaciente: string;
  idFarmaco: string;
}
```

**Respuesta:**

```ts
{
  condiciones: { id: string; nombre: string }[];
  recetas: {
    id: string;
    idFarmaco: string;
    farmacoNombre: string;
    fechaVencimiento: string | null;
    dosis: string | null;
    unidadesPendientes: number | null;
  }[];
}
```

**Reglas:**

- Condición vigente: estudio activo del paciente con último estado `aceptado`,
  vínculo `estudio_condicion` activo y contraindicación activa en
  `contraindicado_en`.
- Receta no vencida: receta activa, estado vigente `disponible`, sin vencer
  (`fecha_vencimiento` nula o mayor/igual a hoy GMT-3) y con unidades pendientes
  (o sin tope de unidades).
- Interacción: existe fila activa en `contraindicado_con` en cualquiera de las
  dos direcciones entre el fármaco elegido y el fármaco de la receta.
- El hospital activo se valida por middleware y service, pero la consulta clínica
  se resuelve por paciente.

## Client

### Rutas

| Ruta                             | Permiso          | Pantalla         |
| -------------------------------- | ---------------- | ---------------- |
| `/dashboard/sala-espera`         | `turnos.atender` | `SalaEspera`     |
| `/dashboard/atencion/:idTurno`   | `turnos.atender` | `AtencionMedica` |

Se agrega “Sala de espera” al grupo Operación de `dashboard-nav.ts` para
`SUPER_ADMIN` y `MEDICO`.

### Sala de espera

- Selector de hospital activo y fecha.
- Lista con hora, estado, paciente, DNI, especialidad y consultorio.
- “Continuar atención” para turnos ya iniciados.
- “Iniciar atención” abre un modal de confirmación con checkbox.
- Al confirmar, se registra `en_atencion` y se navega al detalle.
- Refresco automático cada 15 segundos.

### Atención médica

- Encabezado con paciente, horario, especialidad, consultorio y estado vigente.
- Columna izquierda: `HistorialClinico` reutilizado en alcance clínico.
- Columna derecha:
  - si está en espera, botón para iniciar con doble confirmación;
  - si está en atención, formulario de diagnóstico/observaciones, checks de
    ausencia y emisión de recetas;
  - si ya fue atendido, resumen y vuelta a la sala.
- El botón “Finalizar atención” valida contenido clínico real y abre un modal con
  el reporte y un checkbox de confirmación. El botón de confirmación permanece
  deshabilitado hasta marcar el checkbox.
- Al finalizar navega a `/dashboard/sala-espera?hospitalId=...`.

### Recetas y alertas

- `RecetaForm` incorpora un panel de alertas por fármaco seleccionado.
- El mismo panel se usa en la emisión standalone (`EmitirReceta`).
- Las alertas se consultan con TanStack Query al cambiar el fármaco y se muestran
  como advertencia ámbar (condiciones/interacciones), confirmación verde (sin
  alertas) o advertencia si la consulta falla. Nunca se muestra “sin alertas”
  cuando el server no pudo verificar la seguridad.
- La emisión sigue siendo de un fármaco por vez y conserva las validaciones
  actuales del formulario.

### Recepción

- Se eliminan las props y botones “Llamar” y “Finalizar”.
- Se mantienen recepcionar, asignar turno, historial de visitas y comprobante.
- Las stories de `RecepcionTable` se ajustan a la nueva interfaz.

## Tests

### Server

- `createTurnoService.listarSalaEspera`: filtros por médico/hospital/estados,
  orden con atención en curso primero y `403` sin ficha de médico.
- `createTurnoService.registrarEstado`:
  - solo el médico asignado inicia;
  - finalizar exige consultorio y reporte real;
  - ambos textos genéricos se rechazan;
  - la finalización llama a `finalizarAtencion` y no al alta genérica de estado.
- `registrarVisita`: rechazo de duplicados.
- Rutas: `GET /turnos/sala-espera`, reenvío del reporte, permisos
  `turnos.atender`.
- `createLoteService.obtenerAlertasReceta` y `GET /recetas/alertas`: contrato,
  hospital activo, rol médico y `recetas.emitir`.

### Client

- `typecheck`, `lint`, `build` y `build-storybook`.
- Stories nuevas: `SalaEsperaTable`, `AtencionReporte`, `AlertasRecetaBox`.
- Story actualizada: `RecepcionTable`.

## Validación manual

1. Recepcionar un turno en `/dashboard/recepcion` y verificar que desaparecen
   “Llamar” y “Finalizar”.
2. Entrar como médico a `/dashboard/sala-espera` y ver el paciente en espera.
3. Abrir la atención, revisar el historial y confirmar el inicio.
4. Verificar en recepción que el turno figura “En atención”.
5. Cargar diagnóstico/observaciones y emitir una receta; verificar alertas con un
   fármaco contraindicado.
6. Finalizar: confirmar que no se puede cerrar sin contenido real ni sin marcar el
   checkbox.
7. Confirmar que vuelve a la sala de espera y que la visita aparece en el
   historial del paciente.
8. Repetir con un segundo paciente para validar la continuidad.
