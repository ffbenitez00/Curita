import { z } from 'zod';

/**
 * Payload del resumen clínico.
 *
 * El cliente solo identifica al paciente y el hospital activo. El historial no
 * viaja desde el cliente: el servidor lo vuelve a leer con el mismo gate de
 * recepción que `GET /pacientes/:idPersona/historial`, y recién después llama
 * al modelo. Así el resumen nunca se arma sobre datos manipulados por el
 * navegador.
 */
export const resumenBodySchema = z.object({
  pacienteId: z.uuid(),
  hospitalId: z.uuid().optional(),
});

export type ResumenBody = z.infer<typeof resumenBodySchema>;

/**
 * Salida sin normalizar del modelo. Los topes se aplican después de limpiar
 * escapes y recortar textos, para que una respuesta con formato válido pero
 * excesiva no invalide todo el resumen.
 */
export const categoriaResumenModeloSchema = z.object({
  titulo: z.string(),
  items: z.array(z.string()),
});

export const resumenClinicoModeloSchema = z.object({
  categorias: z.array(categoriaResumenModeloSchema),
});

export type CategoriaResumenModelo = z.infer<
  typeof categoriaResumenModeloSchema
>;
export type ResumenClinicoModelo = z.infer<typeof resumenClinicoModeloSchema>;

/** Categoría ya normalizada que se devuelve al historial para revisar. */
export type CategoriaResumen = {
  titulo: string;
  items: string[];
};
