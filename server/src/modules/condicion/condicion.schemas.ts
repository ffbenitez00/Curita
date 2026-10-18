import { z } from 'zod';

export const condicionIdParamsSchema = z.object({ id: z.uuid() });

export const contraindicadoEnParamsSchema = z.object({
  id: z.uuid(),
  idContraindicado: z.uuid(),
});

export const farmacoContraindicadoParamsSchema = z.object({ id: z.uuid() });

export const farmacoRelacionadoParamsSchema = z.object({
  id: z.uuid(),
  idRelacionado: z.uuid(),
});

export const crearCondicionBodySchema = z.object({
  nombre: z
    .string({ message: 'Ingresá el nombre de la condición.' })
    .trim()
    .min(1, { message: 'Ingresá el nombre de la condición.' })
    .max(100),
  tipo: z.string().trim().max(100).nullish(),
  descripcion: z.string().trim().max(2000).nullish(),
});

// El nombre es unico solo entre activas (indice parcial): repetirlo en otra
// condicion viva choca con 409 en el service, no en el schema.
export const editarCondicionBodySchema = z
  .object({
    nombre: z.string().trim().min(1).max(100).optional(),
    tipo: z.string().trim().max(100).nullish(),
    descripcion: z.string().trim().max(2000).nullish(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debe enviar al menos un campo para actualizar.',
  });

export const agregarContraindicadoEnBodySchema = z.object({
  idFarmaco: z.uuid(),
});

export const agregarContraindicadoConBodySchema = z.object({
  idRelacionado: z.uuid(),
});

export type CondicionIdParams = z.infer<typeof condicionIdParamsSchema>;
export type ContraindicadoEnParams = z.infer<
  typeof contraindicadoEnParamsSchema
>;
export type FarmacoContraindicadoParams = z.infer<
  typeof farmacoContraindicadoParamsSchema
>;
export type FarmacoRelacionadoParams = z.infer<
  typeof farmacoRelacionadoParamsSchema
>;
export type CrearCondicionBody = z.infer<typeof crearCondicionBodySchema>;
export type EditarCondicionBody = z.infer<typeof editarCondicionBodySchema>;
export type ContraindicadoEnBody = z.infer<
  typeof agregarContraindicadoEnBodySchema
>;
export type ContraindicadoConBody = z.infer<
  typeof agregarContraindicadoConBodySchema
>;
