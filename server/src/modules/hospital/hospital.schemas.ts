import { z } from 'zod';

export const listarHospitalesQuerySchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export type ListarHospitalesQuery = z.infer<typeof listarHospitalesQuerySchema>;