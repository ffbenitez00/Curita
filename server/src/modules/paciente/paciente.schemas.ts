import { z } from 'zod';

export const listarPacientesQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(100, { message: 'Máximo 100 caracteres.' })
    .optional(),
  obraSocial: z
    .string()
    .trim()
    .max(100, { message: 'Máximo 100 caracteres.' })
    .optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const pacienteIdParamsSchema = z.object({ idPersona: z.uuid() });

// La fecha se valida con formato AAAA-MM-DD; un rango imposible (p.ej. mes 13)
// lo rechaza Postgres al insertar.
const FECHA_NACIMIENTO = /^\d{4}-\d{2}-\d{2}$/;

export const crearPacienteBodySchema = z.object({
  nombre: z
    .string({ message: 'Ingresá el nombre.' })
    .trim()
    .min(1, { message: 'Ingresá el nombre.' })
    .max(100, { message: 'Máximo 100 caracteres.' }),
  apellido: z
    .string({ message: 'Ingresá el apellido.' })
    .trim()
    .min(1, { message: 'Ingresá el apellido.' })
    .max(100, { message: 'Máximo 100 caracteres.' }),
  numeroDocumento: z
    .number({ message: 'Ingresá el número de documento.' })
    .int({ message: 'El documento debe ser un número entero.' })
    .positive({ message: 'Ingresá un documento válido.' }),
  fechaNacimiento: z
    .string({ message: 'Ingresá la fecha de nacimiento.' })
    .regex(FECHA_NACIMIENTO, {
      message: 'La fecha debe tener formato AAAA-MM-DD.',
    })
    .nullish(),
  sexo: z.enum(['Masculino', 'Femenino', 'Otro'], {
    message: 'Seleccioná un sexo válido.',
  }),
  telefono: z
    .string()
    .trim()
    .max(20, { message: 'Máximo 20 caracteres.' })
    .nullish(),
  email: z
    .string('Ingresá el email.')
    .trim()
    .email({ message: 'Email inválido.' })
    .max(255, { message: 'Máximo 255 caracteres.' })
    .nullish(),
  domicilio: z
    .string()
    .trim()
    .max(255, { message: 'Máximo 255 caracteres.' })
    .nullish(),
  obraSocial: z
    .string()
    .trim()
    .max(100, { message: 'Máximo 100 caracteres.' })
    .nullish(),
});

export type ListarPacientesQuery = z.infer<typeof listarPacientesQuerySchema>;
export type PacienteIdParams = z.infer<typeof pacienteIdParamsSchema>;
export type CrearPacienteBody = z.infer<typeof crearPacienteBodySchema>;
