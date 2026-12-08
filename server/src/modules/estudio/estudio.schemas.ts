import { z } from 'zod';

export const estudioIdParamsSchema = z.object({ id: z.uuid() });

export const estudioAdjuntoParamsSchema = z.object({
  id: z.uuid(),
  idAdjunto: z.uuid(),
});

/** Columnas ordenables del listado de estudios. */
export const ORDEN_ESTUDIOS = [
  'apellido',
  'nombre',
  'estudio',
  'fecha',
  'estado',
  'adjunto',
] as const;

const fechaSchema = z.preprocess(
  (valor) => (valor === '' ? null : valor),
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, {
      message: 'La fecha debe tener formato AAAA-MM-DD.',
    })
    .nullable(),
);

const observacionesSchema = z.preprocess(
  (valor) => (valor === '' ? null : valor),
  z.string().trim().max(2000).nullish(),
);

const idsCondicionesSchema = z.preprocess(
  (valor) => {
    if (typeof valor !== 'string') return valor;
    try {
      return JSON.parse(valor);
    } catch {
      // Se deja el string para que Zod muestre el error de tipo.
      return valor;
    }
  },
  z.array(z.uuid(), { message: 'Las condiciones no son válidas.' }),
);

export const listarEstudiosQuerySchema = z.object({
  idPaciente: z.uuid().optional(),
  idHospital: z.uuid().optional(),
  estado: z
    .enum(['pendiente', 'en_revision', 'aceptado', 'rechazado'])
    .optional(),
  numeroDocumento: z.coerce
    .number()
    .int({ message: 'El documento debe ser un número entero.' })
    .positive({ message: 'Ingresá un documento válido.' })
    .optional(),
  q: z.string().trim().max(100).optional(),
  idCondicion: z.uuid().optional(),
  fechaDesde: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, {
      message: 'La fecha desde debe tener formato AAAA-MM-DD.',
    })
    .optional(),
  fechaHasta: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, {
      message: 'La fecha hasta debe tener formato AAAA-MM-DD.',
    })
    .optional(),
  orden: z.enum(ORDEN_ESTUDIOS).optional(),
  direccion: z.enum(['asc', 'desc']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const crearEstudioBodySchema = z.object({
  // El paciente lo resuelve el service a partir del actor; un administrador
  // puede indicarlo. Si no viene, el service responde 400.
  idPaciente: z.uuid().optional(),
  idHospital: z.uuid().nullish(),
  descripcion: z
    .string({ message: 'Ingresá la descripción del estudio.' })
    .trim()
    .min(1, { message: 'Ingresá la descripción del estudio.' })
    .max(255, { message: 'Máximo 255 caracteres.' }),
  fechaEstudio: fechaSchema.optional(),
  observaciones: observacionesSchema,
  adjuntoUrl: z.url({ message: 'Ingresá una URL válida.' }).max(1024).nullish(),
  idCondiciones: idsCondicionesSchema.default([]),
});

/**
 * Un PATCH puede traer solo archivos: el schema no exige campos de texto. El
 * service valida `SIN_CAMBIOS` cuando tampoco llegaron archivos.
 */
export const actualizarEstudioBodySchema = z.object({
  descripcion: z.string().trim().min(1).max(255).optional(),
  fechaEstudio: fechaSchema.optional(),
  observaciones: observacionesSchema,
  idCondiciones: idsCondicionesSchema.optional(),
  idsAdjuntosEliminar: z.preprocess((valor) => {
    if (typeof valor !== 'string') return valor;
    try {
      return JSON.parse(valor);
    } catch {
      return valor;
    }
  }, z.array(z.uuid()).max(10).default([])),
});

// El enum no incluye `cancelable`: el schema de la Task 4 lo definio con tres
// valores y en el Bloque 5 se sumo `rechazado` como salida de la revision.
export const registrarEstadoEstudioBodySchema = z.object({
  estado: z.enum(['pendiente', 'en_revision', 'aceptado', 'rechazado']),
  observacion: z.string().trim().max(2000).nullish(),
});

export type ListarEstudiosQuery = z.infer<typeof listarEstudiosQuerySchema>;
export type CrearEstudioBody = z.infer<typeof crearEstudioBodySchema>;
export type ActualizarEstudioBody = z.infer<typeof actualizarEstudioBodySchema>;
export type RegistrarEstadoEstudioBody = z.infer<
  typeof registrarEstadoEstudioBodySchema
>;
export type EstudioAdjuntoParams = z.infer<typeof estudioAdjuntoParamsSchema>;
