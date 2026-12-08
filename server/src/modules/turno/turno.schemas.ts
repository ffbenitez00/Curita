import { z } from 'zod';

import { minutosDeHora } from '../../lib/fecha-hora.js';

const HORA = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const fechaSchema = z
  .string({ message: 'Ingresá la fecha.' })
  .regex(FECHA, { message: 'La fecha debe tener formato AAAA-MM-DD.' });

const horaSchema = z
  .string({ message: 'Ingresá la hora.' })
  .regex(HORA, { message: 'Hora inválida.' });

const estadoTurnoSchema = z.enum([
  'inactivo',
  'disponible',
  'solicitado',
  'en_espera',
  'en_atencion',
  'atendido',
  'cancelado',
  'ausente',
]);

export const turnoIdParamsSchema = z.object({ id: z.uuid() });

// El detalle de un turno se acota al hospital activo cuando viene indicado. El
// portal del paciente lo consulta sin hospital (rol global) y el service
// resuelve el alcance por fila.
export const turnoQuerySchema = z.object({ hospitalId: z.uuid().optional() });

/**
 * Sala de espera del médico. Sin fecha se usa el día actual en GMT-3; el
 * hospital es obligatorio porque la vista siempre opera sobre la asignación
 * activa del profesional.
 */
export const salaEsperaQuerySchema = z.object({
  hospitalId: z.uuid(),
  fecha: fechaSchema.optional(),
});

export const listarTurnosQuerySchema = z
  .object({
    // Opcional: sin hospital el PACIENTE global consulta todos los hospitales.
    hospitalId: z.uuid().optional(),
    // Compatibilidad: `fecha` equivale a un rango de un solo dia.
    fecha: fechaSchema.optional(),
    fechaDesde: fechaSchema.optional(),
    fechaHasta: fechaSchema.optional(),
    idPersona: z.uuid().optional(),
    idEspecialidad: z.uuid().optional(),
    idConsultorio: z.uuid().optional(),
    estado: estadoTurnoSchema.optional(),
    /** DNI del paciente asignado al turno (recepcion). */
    numeroDocumento: z.coerce.number().int().positive().optional(),
    /** Mis turnos ordena por fecha; default asc para compatibilidad. */
    orden: z.enum(['fecha']).optional(),
    direccion: z.enum(['asc', 'desc']).optional(),
    pagina: z.coerce.number().int().min(1).default(1),
    porPagina: z.coerce.number().int().min(1).max(100).default(50),
  })
  .refine(
    (data) => Boolean(data.fecha || (data.fechaDesde && data.fechaHasta)),
    {
      message: 'Indicá una fecha o un rango de fechas.',
      path: ['fechaDesde'],
    },
  )
  .refine(
    (data) =>
      !data.fechaDesde ||
      !data.fechaHasta ||
      data.fechaDesde <= data.fechaHasta,
    {
      message: 'La fecha desde no puede ser posterior a la fecha hasta.',
      path: ['fechaHasta'],
    },
  );

/**
 * `hospitalId` va en el body y no en el path porque el turno se crea contra el
 * hospital que el actor elige, no contra uno fijo de la ruta. El middleware de
 * autorizacion lo toma de aca para resolver `idHospitalActivo`.
 */
export const crearTurnoBodySchema = z
  .object({
    hospitalId: z.uuid(),
    idPersona: z.uuid(),
    idEspecialidad: z.uuid(),
    idConsultorio: z.uuid().nullish(),
    fecha: fechaSchema,
    horaInicio: horaSchema,
    horaFin: horaSchema,
  })
  // Replica el `check` turno_horas_coherentes_check: validar aca devuelve 400
  // con mensaje de negocio en vez de un 500 por violacion de constraint.
  .refine((data) => data.horaFin > data.horaInicio, {
    message: 'La hora de fin debe ser posterior a la de inicio.',
    path: ['horaFin'],
  });

/**
 * Programacion masiva: todos los dias del rango que caigan en `diasSemana` y
 * todos los turnos de la franja se crean con el mismo medico, especialidad y
 * consultorio. `diasSemana` usa la convencion ISO (1 = lunes ... 7 = domingo).
 */
export const crearTandaBodySchema = z
  .object({
    hospitalId: z.uuid(),
    idPersona: z.uuid(),
    idEspecialidad: z.uuid(),
    idConsultorio: z.uuid().nullish(),
    dias: z.object({
      desde: fechaSchema,
      hasta: fechaSchema,
      diasSemana: z
        .array(z.coerce.number().int().min(1).max(7))
        .min(1, { message: 'Elegí al menos un día de la semana.' })
        .max(7),
    }),
    franja: z.object({
      horaInicio: horaSchema,
      horaFin: horaSchema,
    }),
    cantidadTurnos: z.coerce.number().int().min(1).max(200),
    /**
     * `true` (default) mantiene el comportamiento historico: la tanda nace
     * disponible. `false` la crea inactiva para publicarla despues.
     */
    publicarInmediatamente: z.boolean().default(true),
  })
  .refine((data) => data.dias.desde <= data.dias.hasta, {
    message: 'La fecha desde no puede ser posterior a la fecha hasta.',
    path: ['dias', 'hasta'],
  })
  .refine((data) => data.franja.horaFin > data.franja.horaInicio, {
    message: 'La hora de fin debe ser posterior a la de inicio.',
    path: ['franja', 'horaFin'],
  })
  .refine(
    (data) => {
      const total =
        minutosDeHora(data.franja.horaFin) -
        minutosDeHora(data.franja.horaInicio);
      return total > 0 && total % data.cantidadTurnos === 0;
    },
    {
      message:
        'La franja no se puede dividir en esa cantidad de turnos de igual duración.',
      path: ['cantidadTurnos'],
    },
  );

export const actualizarConsultorioBodySchema = z.object({
  hospitalId: z.uuid(),
  idConsultorio: z.uuid().nullable(),
});

export const bajaTurnosBodySchema = z.object({
  hospitalId: z.uuid(),
  ids: z
    .array(z.uuid())
    .min(1, { message: 'Elegí al menos un turno.' })
    .max(200),
});

export const publicarTurnosBodySchema = bajaTurnosBodySchema;

// El hospital viaja en el body para que el middleware pueda acotar el alcance
// igual que en `POST /turnos`.
export const registrarEstadoTurnoBodySchema = z.object({
  hospitalId: z.uuid(),
  estado: estadoTurnoSchema,
  idPaciente: z.uuid().nullish(),
  // Reporte clínico obligatorio al finalizar (`estado: atendido`). El servicio
  // exige al menos uno de los dos y normaliza los vacíos a null.
  diagnostico: z.string().trim().max(255).nullish(),
  observacion: z.string().trim().max(2000).nullish(),
});

export const registrarVisitaBodySchema = z.object({
  hospitalId: z.uuid(),
  idPaciente: z.uuid(),
  numeroEstadoTurno: z.coerce.number().int().min(1),
  observacion: z.string().trim().max(2000).nullish(),
  diagnostico: z.string().trim().max(255).nullish(),
});

export const consultoriosQuerySchema = z.object({
  hospitalId: z.uuid(),
});

export const crearConsultorioBodySchema = z.object({
  hospitalId: z.uuid(),
  numero: z.coerce.number().int().min(1),
});

/**
 * Asignacion manual desde recepcion: el turno ya programado se le entrega a un
 * paciente registrado. El alta de la persona (si no existe) es un request
 * previo a `POST /personas`.
 */
export const asignarTurnoManualBodySchema = z.object({
  hospitalId: z.uuid(),
  idTurno: z.uuid(),
  idPaciente: z.uuid(),
});

/**
 * Reserva del portal del paciente. `idPaciente` viaja en el body para que el
 * service pueda exigir que coincida con `actor.idPersona`.
 */
export const solicitarTurnoBodySchema = z.object({
  hospitalId: z.uuid(),
  idPaciente: z.uuid(),
});

/**
 * Cancelación de la propia solicitud. No lleva paciente: el service toma el del
 * estado vigente y exige que sea el actor. El hospital acota el alcance.
 */
export const cancelarSolicitudTurnoBodySchema = z.object({
  hospitalId: z.uuid(),
});

/**
 * Acción masiva de recepción: cierra como `ausente` los turnos `solicitado`
 * de una fecha que ya superaron la tolerancia del hospital. La fecha es
 * obligatoria para no arrastrar ausencias de otros días.
 */
export const marcarAusentesBodySchema = z.object({
  hospitalId: z.uuid(),
  fecha: fechaSchema,
});

export const listarVisitasQuerySchema = z
  .object({
    idPaciente: z.uuid().optional(),
    idTurno: z.uuid().optional(),
    limite: z.coerce.number().int().min(1).max(500).default(100),
  })
  .refine((data) => Boolean(data.idPaciente || data.idTurno), {
    message: 'Indicá un paciente o un turno.',
    path: ['idPaciente'],
  });

export type ListarTurnosQuery = z.infer<typeof listarTurnosQuerySchema>;
export type SalaEsperaQuery = z.infer<typeof salaEsperaQuerySchema>;
export type CrearTurnoBody = z.infer<typeof crearTurnoBodySchema>;
export type CrearTandaBody = z.infer<typeof crearTandaBodySchema>;
export type ActualizarConsultorioBody = z.infer<
  typeof actualizarConsultorioBodySchema
>;
export type BajaTurnosBody = z.infer<typeof bajaTurnosBodySchema>;
export type PublicarTurnosBody = z.infer<typeof publicarTurnosBodySchema>;
export type RegistrarEstadoTurnoBody = z.infer<
  typeof registrarEstadoTurnoBodySchema
>;
export type RegistrarVisitaBody = z.infer<typeof registrarVisitaBodySchema>;
export type CrearConsultorioBody = z.infer<typeof crearConsultorioBodySchema>;
export type AsignarTurnoManualBody = z.infer<
  typeof asignarTurnoManualBodySchema
>;
export type SolicitarTurnoBody = z.infer<typeof solicitarTurnoBodySchema>;
export type CancelarSolicitudTurnoBody = z.infer<
  typeof cancelarSolicitudTurnoBodySchema
>;
export type MarcarAusentesBody = z.infer<typeof marcarAusentesBodySchema>;
export type ListarVisitasQuery = z.infer<typeof listarVisitasQuerySchema>;
