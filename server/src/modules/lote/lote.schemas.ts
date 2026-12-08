import { z } from 'zod';

import { estadoLoteEnum } from '../../db/schema/lote.js';
import { estadoRecetaEnum } from '../../db/schema/receta.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const loteIdParamsSchema = z.object({ id: z.uuid() });
export const recetaIdParamsSchema = z.object({ id: z.uuid() });

/**
 * El hospital viaja en el query de las lecturas y en el body de las
 * escrituras, para que el middleware de autorizacion pueda acotar el alcance en
 * los dos casos. Ver `lote.routes.ts`.
 */
/** Columnas ordenables del listado de lotes. */
export const ORDEN_LOTES = [
  'farmaco',
  'cantidad',
  'disponible',
  'vencimiento',
  'estado',
] as const;

export const listarLotesQuerySchema = z.object({
  hospitalId: z.uuid(),
  idFarmaco: z.uuid().optional(),
  /** Búsqueda por fármaco (nombre/presentación/laboratorio) o código de lote. */
  q: z.string().trim().min(1).max(120).optional(),
  orden: z.enum(ORDEN_LOTES).optional(),
  direccion: z.enum(['asc', 'desc']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

// El plan no declara el schema de `GET /recetas`; se replica el de lotes con
// el filtro por paciente, que es el que usa un PACIENTE para ver las suyas.
/** Columnas ordenables del listado de recetas. */
export const ORDEN_RECETAS = [
  'apellido',
  'nombre',
  'farmaco',
  'pendientes',
  'fecha',
  'estado',
] as const;

export const listarRecetasQuerySchema = z.object({
  /**
   * Hospital de contexto. Opcional para flujos cross-hospital (p. ej.
   * dispensación): la receta conserva su hospital de origen, pero el paciente
   * puede dispensarla en cualquier hospital.
   */
  hospitalId: z.uuid().optional(),
  idFarmaco: z.uuid().optional(),
  idPaciente: z.uuid().optional(),
  /** Búsqueda por paciente (nombre/apellido/DNI) o fármaco. */
  q: z.string().trim().min(1).max(120).optional(),
  // Estado vigente de la receta; el repositorio lo resuelve en `estado_receta`.
  estado: z.enum(estadoRecetaEnum.enumValues).optional(),
  /**
   * Farmacia lo usa para no ofrecer recetas vencidas. La comparacion se hace
   * contra la fecha local GMT-3, no contra el reloj UTC del servidor.
   */
  soloVigentes: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
  orden: z.enum(ORDEN_RECETAS).optional(),
  direccion: z.enum(['asc', 'desc']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
  /** Paginación por pacientes (staff): total/página cuentan usuarios. */
  paginarPorPaciente: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
});

/**
 * Listado del portal del paciente: no viaja `hospitalId` porque sus recetas
 * cruzan todos los hospitales, y el paciente siempre es el actor.
 */
export const listarMisRecetasQuerySchema = listarRecetasQuerySchema.omit({
  hospitalId: true,
  idFarmaco: true,
  idPaciente: true,
});

export type ListarMisRecetasQuery = z.infer<typeof listarMisRecetasQuerySchema>;

/**
 * Vista independiente del médico: recetas que él firmó, en cualquier hospital.
 * El `hospitalId` es un filtro opcional, nunca un ámbito de autorización (el
 * prescriptor sale del actor, salvo en roles con `recetas.ver_todos`, que pueden
 * pedir las emisiones de un médico concreto).
 */
export const listarMisEmisionesQuerySchema = listarRecetasQuerySchema
  .omit({
    idFarmaco: true,
    idPaciente: true,
    paginarPorPaciente: true,
  })
  .extend({
    idPersona: z.uuid().optional(),
  });

export type ListarMisEmisionesQuery = z.infer<
  typeof listarMisEmisionesQuerySchema
>;

/**
 * Stock disponible de un fármaco en el hospital: los lotes `disponibles` con
 * saldo. El hospital viaja en el query (el middleware acota el alcance) y el
 * fármaco es obligatorio porque el stock siempre se consulta por fármaco.
 */
/**
 * Alertas de prescripción: el médico indica el paciente y el fármaco que está
 * por recetar. El hospital activo viaja en el query para que el middleware
 * acote el alcance, aunque la consulta clínica se resuelva por paciente.
 */
export const alertasRecetaQuerySchema = z.object({
  hospitalId: z.uuid(),
  idPaciente: z.uuid(),
  idFarmaco: z.uuid(),
});

export const stockLotesQuerySchema = z.object({
  hospitalId: z.uuid(),
  idFarmaco: z.uuid(),
});

const codigoLoteSchema = z
  .string()
  .trim()
  .min(1, { message: 'El código de lote es obligatorio.' })
  .max(64, { message: 'El código de lote no puede superar 64 caracteres.' });

const fechaLoteSchema = z
  .string()
  .regex(FECHA, { message: 'La fecha debe tener formato AAAA-MM-DD.' });

/**
 * La fabricación es opcional: la columna ya es nullable y un remito puede no
 * traerla. Si viene, se valida como cualquier otra fecha del lote.
 */
function validarFechasLote(
  value: {
    fechaFabricacion?: string | null;
    fechaVencimiento: string;
  },
  ctx: z.RefinementCtx,
) {
  if (!value.fechaFabricacion) return;

  const hoy = new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  });
  if (value.fechaFabricacion > hoy) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['fechaFabricacion'],
      message: 'La fecha de fabricación no puede ser futura.',
    });
  }
  if (value.fechaVencimiento < value.fechaFabricacion) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['fechaVencimiento'],
      message:
        'La fecha de vencimiento no puede ser anterior a la fecha de fabricación.',
    });
  }
}

export const crearLoteBodySchema = z
  .object({
    hospitalId: z.uuid(),
    codigoLote: codigoLoteSchema,
    idFarmaco: z.uuid(),
    fechaFabricacion: fechaLoteSchema.nullish(),
    fechaVencimiento: fechaLoteSchema,
    cantidad: z.coerce.number().int().min(1, {
      message: 'La cantidad debe ser mayor a cero.',
    }),
  })
  .superRefine(validarFechasLote);

export const actualizarLoteBodySchema = z
  .object({
    hospitalId: z.uuid(),
    codigoLote: codigoLoteSchema,
    fechaFabricacion: fechaLoteSchema.nullish(),
    fechaVencimiento: fechaLoteSchema,
    cantidad: z.coerce.number().int().min(0, {
      message: 'La cantidad no puede ser negativa.',
    }),
  })
  .superRefine(validarFechasLote);

// El estado sale del enum de la base y no de una lista escrita a mano: si la
// migracion agrega un valor, el schema lo acepta sin editarse a mano.
export const registrarEstadoLoteBodySchema = z.object({
  hospitalId: z.uuid(),
  estado: z.enum(estadoLoteEnum.enumValues),
});

export const registrarEstadoRecetaBodySchema = z.object({
  hospitalId: z.uuid(),
  estado: z.enum(estadoRecetaEnum.enumValues),
});

export const estadoLoteQuerySchema = z.object({ hospitalId: z.uuid() });

// El hospital es `hospitalId` (no `idHospital`): `loteRequireHospital` lee el
// alcance del body con `hospitalIdBody: 'hospitalId'`, igual que en lotes,
// estados y retiros. El service deriva el hospital del actor, no del body.
export const crearRecetaBodySchema = z.object({
  hospitalId: z.uuid(),
  idPaciente: z.uuid(),
  idPersona: z.uuid(),
  idFarmaco: z.uuid(),
  unidades: z.coerce.number().int().min(1).nullish(),
  dosis: z.string().trim().max(100).nullish(),
  descripcion: z.string().trim().max(2000).nullish(),
  fechaVencimiento: z
    .string()
    .regex(FECHA, { message: 'La fecha debe tener formato AAAA-MM-DD.' })
    .nullish(),
});

/**
 * Edición de una receta: el paciente y el médico no se cambian. El hospital
 * sigue viajando en el body para que `requireHospital` acote el alcance.
 */
export const actualizarRecetaBodySchema = crearRecetaBodySchema.omit({
  idPaciente: true,
  idPersona: true,
});

/**
 * Alta en tanda desde la consulta: el médico sale del actor, no del body. El
 * lote es atómico; si un fármaco no existe se revierte todo.
 */
const recetaLoteItemSchema = crearRecetaBodySchema.omit({
  hospitalId: true,
  idPaciente: true,
  idPersona: true,
});

export const crearRecetasLoteBodySchema = z.object({
  hospitalId: z.uuid(),
  idPaciente: z.uuid(),
  recetas: z.array(recetaLoteItemSchema).min(1).max(50),
});

/** Baja de una receta: el hospital viaja en el query, igual que las lecturas. */
export const recetaHospitalQuerySchema = z.object({ hospitalId: z.uuid() });

// Dispensación contra una receta: el lote y la cantidad salen del cuerpo, y el
// hospital lo verifica `requireHospital` (y el service lo deriva del actor).
export const dispensarRecetaBodySchema = z.object({
  hospitalId: z.uuid(),
  idLote: z.uuid(),
  cantidad: z.coerce.number().int().min(1, {
    message: 'La cantidad debe ser mayor a cero.',
  }),
});

export type ListarLotesQuery = z.infer<typeof listarLotesQuerySchema>;
export type StockLotesQuery = z.infer<typeof stockLotesQuerySchema>;
export type AlertasRecetaQuery = z.infer<typeof alertasRecetaQuerySchema>;
export type ListarRecetasQuery = z.infer<typeof listarRecetasQuerySchema>;
export type CrearLoteBody = z.infer<typeof crearLoteBodySchema>;
export type ActualizarLoteBody = z.infer<typeof actualizarLoteBodySchema>;
export type CrearRecetaBody = z.infer<typeof crearRecetaBodySchema>;
export type ActualizarRecetaBody = z.infer<typeof actualizarRecetaBodySchema>;
export type CrearRecetasLoteBody = z.infer<typeof crearRecetasLoteBodySchema>;
export type RegistrarEstadoLoteBody = z.infer<
  typeof registrarEstadoLoteBodySchema
>;
export type RegistrarEstadoRecetaBody = z.infer<
  typeof registrarEstadoRecetaBodySchema
>;
export type DispensarRecetaBody = z.infer<typeof dispensarRecetaBodySchema>;
