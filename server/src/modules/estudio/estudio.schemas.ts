import { z } from 'zod';

export const estudioIdParamsSchema = z.object({ id: z.uuid() });

export const listarEstudiosQuerySchema = z.object({
  idPaciente: z.uuid().optional(),
  idHospital: z.uuid().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const crearEstudioBodySchema = z.object({
  idPaciente: z.uuid(),
  idHospital: z.uuid().nullish(),
  descripcion: z
    .string({ message: 'Ingresá la descripción del estudio.' })
    .trim()
    .min(1, { message: 'Ingresá la descripción del estudio.' })
    .max(255, { message: 'Máximo 255 caracteres.' }),
  adjuntoUrl: z.url({ message: 'Ingresá una URL válida.' }).max(1024).nullish(),
  idCondiciones: z.array(z.uuid()).default([]),
});

// El enum no incluye `cancelable`: el schema de la Task 4 lo definio con tres
// valores, asi que la cadena va pendiente -> en_revision -> aceptado y termina.
export const registrarEstadoEstudioBodySchema = z.object({
  estado: z.enum(['pendiente', 'en_revision', 'aceptado']),
});

export type ListarEstudiosQuery = z.infer<typeof listarEstudiosQuerySchema>;
export type CrearEstudioBody = z.infer<typeof crearEstudioBodySchema>;
export type RegistrarEstadoEstudioBody = z.infer<
  typeof registrarEstadoEstudioBodySchema
>;
