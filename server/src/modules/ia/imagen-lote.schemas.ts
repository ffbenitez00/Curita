import { z } from 'zod';

/**
 * Payload multipart de la lectura de imágenes de lotes.
 *
 * `hospitalId` viaja como campo de texto para que los mismos middlewares de
 * alcance que `POST /lotes` validen la asignación del actor. La imagen va en el
 * campo `imagen` y nunca se persiste.
 */
export const imagenLoteBodySchema = z.object({
  hospitalId: z.uuid(),
});

export type ImagenLoteBody = z.infer<typeof imagenLoteBodySchema>;

/**
 * Salida sin normalizar del modelo: acepta representaciones frecuentes del
 * remito para que un dato ilegible se convierta en `null` en el servidor, no en
 * un valor inventado ni en un error que bloquee toda la lectura.
 */
export const camposLoteModeloSchema = z.object({
  gtin: z.string().nullable(),
  codigoLote: z.string().nullable(),
  cantidad: z.union([z.number(), z.string()]).nullable(),
  fechaFabricacion: z.string().nullable(),
  fechaVencimiento: z.string().nullable(),
  nombreFarmaco: z.string().nullable(),
});

export type CamposLoteModelo = z.infer<typeof camposLoteModeloSchema>;

/** Campos ya normalizados que se devuelven al formulario para su revisión. */
export type CamposLoteExtraidos = {
  /** GTIN-14 leído de `(02)`; se usa para encontrar el fármaco en el catálogo. */
  gtin: string | null;
  /** Número de lote leído de `(10)`. */
  codigoLote: string | null;
  /** `(37)` envases secundarios: se cargan como unidades del lote. */
  cantidad: number | null;
  fechaFabricacion: string | null;
  fechaVencimiento: string | null;
  /** Texto leído para buscar el fármaco; nunca un id seleccionado por IA. */
  nombreFarmaco: string | null;
};
