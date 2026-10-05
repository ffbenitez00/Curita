import { z } from 'zod';

export const farmacoIdParamsSchema = z.object({ id: z.uuid() });

export const buscarFarmacoQuerySchema = z.object({
  search: z
    .string({ message: 'Ingresa un termino de busqueda.' })
    .trim()
    .min(1, { message: 'Ingresa un termino de busqueda.' })
    .max(100),
  limite: z.coerce.number().int().min(1).max(50).default(20),
});

// `cantidad` + `unidad` en `farmaco` representan el contenido del envase, no
// stock: "60 ml de gotas", "500 mg de pastillas". El stock real vive en `lote`.
export const crearFarmacoBodySchema = z.object({
  nombreComercial: z
    .string({ message: 'Ingresa el nombre comercial.' })
    .trim()
    .min(1, { message: 'Ingresa el nombre comercial.' })
    .max(500),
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
