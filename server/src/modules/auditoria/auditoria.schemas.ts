import { z } from 'zod';

export const auditoriaIdParamsSchema = z.object({ id: z.uuid() });

const fechaHoraSchema = z
  .string()
  .trim()
  .refine((valor) => !Number.isNaN(Date.parse(valor)), {
    message: 'La fecha no es válida.',
  });

export const listarAuditoriaQuerySchema = z.object({
  idHospital: z.uuid().optional(),
  idUsuario: z.uuid().optional(),
  modulo: z.string().trim().max(50).optional(),
  accion: z.string().trim().max(50).optional(),
  entidad: z.string().trim().max(100).optional(),
  idEntidad: z.string().trim().max(100).optional(),
  q: z.string().trim().max(100).optional(),
  fechaDesde: fechaHoraSchema.optional(),
  fechaHasta: fechaHoraSchema.optional(),
  orden: z
    .enum([
      'fecha',
      'modulo',
      'usuario',
      'accion',
      'hospital',
      'entidad',
      'descripcion',
    ])
    .optional(),
  direccion: z.enum(['asc', 'desc']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListarAuditoriaQuery = z.infer<typeof listarAuditoriaQuerySchema>;
