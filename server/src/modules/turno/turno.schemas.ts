import { z } from 'zod';

const HORA = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const turnoIdParamsSchema = z.object({ id: z.uuid() });

export const listarTurnosQuerySchema = z.object({
  hospitalId: z.uuid(),
  fecha: z
    .string({ message: 'Ingresá la fecha.' })
    .regex(FECHA, { message: 'La fecha debe tener formato AAAA-MM-DD.' }),
  idPersona: z.uuid().optional(),
  idEspecialidad: z.uuid().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(50),
});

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
    fecha: z
      .string({ message: 'Ingresá la fecha.' })
      .regex(FECHA, { message: 'La fecha debe tener formato AAAA-MM-DD.' }),
    horaInicio: z
      .string({ message: 'Ingresá la hora de inicio.' })
      .regex(HORA, { message: 'Hora inválida.' }),
    horaFin: z
      .string({ message: 'Ingresá la hora de fin.' })
      .regex(HORA, { message: 'Hora inválida.' }),
  })
  // Replica el `check` turno_horas_coherentes_check: validar aca devuelve 400
  // con mensaje de negocio en vez de un 500 por violacion de constraint.
  .refine((data) => data.horaFin > data.horaInicio, {
    message: 'La hora de fin debe ser posterior a la de inicio.',
    path: ['horaFin'],
  });

// El hospital viaja en el body para que el middleware pueda acotar el alcance
// igual que en `POST /turnos`.
export const registrarEstadoTurnoBodySchema = z.object({
  hospitalId: z.uuid(),
  estado: z.enum([
    'disponible',
    'solicitado',
    'en_espera',
    'en_atencion',
    'atendido',
    'cancelado',
  ]),
  idPaciente: z.uuid().nullish(),
  idConsultorio: z.uuid().nullish(),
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

export type ListarTurnosQuery = z.infer<typeof listarTurnosQuerySchema>;
export type CrearTurnoBody = z.infer<typeof crearTurnoBodySchema>;
export type RegistrarEstadoTurnoBody = z.infer<
  typeof registrarEstadoTurnoBodySchema
>;
export type RegistrarVisitaBody = z.infer<typeof registrarVisitaBodySchema>;
export type CrearConsultorioBody = z.infer<typeof crearConsultorioBodySchema>;
