import { z } from 'zod';

export const farmacoIdParamsSchema = z.object({ id: z.uuid() });
export const principioActivoIdParamsSchema = z.object({ id: z.uuid() });
export const excipienteIdParamsSchema = z.object({ id: z.uuid() });

// `search` es opcional: sin termino el catalogo lista todo lo activo (pestana
// Catalogo). Con termino filtra por nombre comercial, GTIN, descripcion y
// laboratorio.
/** Columnas ordenables del catálogo de fármacos. */
export const ORDEN_FARMACOS = [
  'nombreComercial',
  'presentacion',
  'contenido',
] as const;

export const buscarFarmacoQuerySchema = z.object({
  search: z.string().trim().max(100).default(''),
  orden: z.enum(ORDEN_FARMACOS).optional(),
  direccion: z.enum(['asc', 'desc']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(50).default(20),
});

// `cantidad` + `unidad` en `farmaco` representan el contenido **total del
// envase**, no la dosis por unidad ni el stock: "10000 mg" para 20 comprimidos
// de 500 mg, "2880 mg" para un frasco de 120 ml con 120 mg/5 ml. El stock real
// vive en `lote`.
export const crearFarmacoBodySchema = z.object({
  nombreComercial: z
    .string({ message: 'Ingresa el nombre comercial.' })
    .trim()
    .min(1, { message: 'Ingresa el nombre comercial.' })
    .max(500),
  // GTIN-14 como texto: se conservan los ceros a la izquierda. No se valida el
  // digito verificador (los valores de la demo son inventados).
  gtin: z
    .string({ message: 'Ingresa el GTIN de 14 dígitos.' })
    .trim()
    .regex(/^\d{14}$/, { message: 'El GTIN debe tener 14 dígitos.' }),
  descripcion: z.string().trim().max(2000).nullish(),
  presentacion: z.string().trim().max(100).nullish(),
  cantidad: z.coerce.number().int().min(1).nullish(),
  unidad: z.string().trim().max(20).nullish(),
  laboratorio: z.string().trim().max(255).nullish(),
  principiosActivos: z
    .array(
      z.object({
        idPrincipioActivo: z.uuid(),
        cantidad: z.coerce.number().int().min(1).nullish(),
        unidad: z.string().trim().max(20).nullish(),
      }),
    )
    .default([]),
  excipientes: z
    .array(
      z.object({
        idExcipiente: z.uuid(),
        cantidad: z.coerce.number().int().min(1).nullish(),
        unidad: z.string().trim().max(20).nullish(),
        funcion: z.string().trim().max(100).nullish(),
      }),
    )
    .default([]),
  contraindicadoEn: z.array(z.uuid()).default([]),
  contraindicadoCon: z.array(z.uuid()).default([]),
});

export type BuscarFarmacoQuery = z.infer<typeof buscarFarmacoQuerySchema>;
export type CrearFarmacoBody = z.infer<typeof crearFarmacoBodySchema>;

/**
 * Editar reemplaza la fila base y toda la composicion/contraindicaciones: el
 * formulario manda el estado completo del farmaco, asi que el body es el mismo
 * del alta.
 */
export const actualizarFarmacoBodySchema = crearFarmacoBodySchema;

/**
 * Catalogos globales de composicion. Se exponen como `nombre` (la columna es
 * `nombre_generico`) para que el contrato sea uniforme con los listados.
 */
export const crearPrincipioActivoBodySchema = z.object({
  nombre: z
    .string({ message: 'Ingresa el nombre.' })
    .trim()
    .min(1, { message: 'Ingresa el nombre.' })
    .max(100),
});
export const actualizarPrincipioActivoBodySchema =
  crearPrincipioActivoBodySchema;

export const crearExcipienteBodySchema = crearPrincipioActivoBodySchema;
export const actualizarExcipienteBodySchema = crearExcipienteBodySchema;

export type ActualizarFarmacoBody = z.infer<typeof actualizarFarmacoBodySchema>;
export type CrearPrincipioActivoBody = z.infer<
  typeof crearPrincipioActivoBodySchema
>;
export type ActualizarPrincipioActivoBody = CrearPrincipioActivoBody;
export type CrearExcipienteBody = z.infer<typeof crearExcipienteBodySchema>;
export type ActualizarExcipienteBody = CrearExcipienteBody;
