import { z } from 'zod';

export const historialParamsSchema = z.object({ idPersona: z.uuid() });

/**
 * El historial no vive en un hospital fijo: el actor declara sobre cual opera y
 * el middleware resuelve `idHospitalActivo` contra sus asignaciones. Los
 * administradores pueden omitirlo porque el historial es global.
 */
export const historialQuerySchema = z.object({
  hospitalId: z.uuid().optional(),
  alcance: z.enum(['clinico', 'completo']).default('clinico'),
});

export type HistorialQuery = z.infer<typeof historialQuerySchema>;
