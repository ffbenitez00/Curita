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
export const listarLotesQuerySchema = z.object({
  hospitalId: z.uuid(),
  idFarmaco: z.uuid().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

// El plan no declara el schema de `GET /recetas`; se replica el de lotes con
// el filtro por paciente, que es el que usa un PACIENTE para ver las suyas.
export const listarRecetasQuerySchema = z.object({
  hospitalId: z.uuid(),
  idFarmaco: z.uuid().optional(),
  idPaciente: z.uuid().optional(),
  // Estado vigente de la receta; el repositorio lo resuelve en `estado_receta`.
  estado: z.enum(estadoRecetaEnum.enumValues).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

/**
 * Stock disponible de un fármaco en el hospital: los lotes `disponibles` con
 * saldo. El hospital viaja en el query (el middleware acota el alcance) y el
 * fármaco es obligatorio porque el stock siempre se consulta por fármaco.
 */
export const stockLotesQuerySchema = z.object({
  hospitalId: z.uuid(),
  idFarmaco: z.uuid(),
});

export const crearLoteBodySchema = z.object({
  hospitalId: z.uuid(),
  idFarmaco: z.uuid(),
  fechaFabricacion: z.coerce.date().nullish(),
  fechaVencimiento: z.coerce.date().nullish(),
  cantidad: z.coerce.number().int().min(1, {
    message: 'La cantidad debe ser mayor a cero.',
  }),
});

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
export type ListarRecetasQuery = z.infer<typeof listarRecetasQuerySchema>;
export type CrearLoteBody = z.infer<typeof crearLoteBodySchema>;
export type CrearRecetaBody = z.infer<typeof crearRecetaBodySchema>;
export type RegistrarEstadoLoteBody = z.infer<
  typeof registrarEstadoLoteBodySchema
>;
export type RegistrarEstadoRecetaBody = z.infer<
  typeof registrarEstadoRecetaBodySchema
>;
export type DispensarRecetaBody = z.infer<typeof dispensarRecetaBodySchema>;
