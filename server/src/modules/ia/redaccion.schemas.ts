import { z } from 'zod';

/**
 * Unico payload de la redacción: el texto de la observación.
 *
 * No viajan id de turno, de paciente, de hospital ni diagnóstico: el servidor
 * resuelve la vista activa por el header y nunca mezcla este feature con el
 * asistente ni con el resumen clínico.
 */
export const redactarObservacionBodySchema = z.object({
  observacion: z
    .string({ message: 'Escribí las observaciones a redactar.' })
    .trim()
    .min(3, { message: 'Escribí una observación más concreta.' })
    .max(2000, { message: 'La observación es demasiado larga.' }),
});

export type RedactarObservacionBody = z.infer<
  typeof redactarObservacionBodySchema
>;

/** Salida estructurada del modelo: una sola propuesta, sin metadatos clínicos. */
export const propuestaRedaccionSchema = z.object({
  propuesta: z.string().trim().min(1).max(2000),
});

export type PropuestaRedaccionModelo = z.infer<typeof propuestaRedaccionSchema>;
