import { z } from 'zod';

/** Columnas ordenables del listado de pacientes. */
export const ORDEN_PACIENTES = [
  'apellido',
  'nombre',
  'documento',
  'obraSocial',
  'contacto',
] as const;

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
  // Filtro opcional: "pacientes del hospital" derivados de sus turnos (D3).
  hospitalId: z.uuid({ message: 'El hospitalId debe ser un UUID.' }).optional(),
  orden: z.enum(ORDEN_PACIENTES).optional(),
  direccion: z.enum(['asc', 'desc']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const pacienteIdParamsSchema = z.object({ idPersona: z.uuid() });

/** DNI-primero: chequea si una persona existe y si ya tiene ficha/rol Paciente. */
export const disponibilidadPacienteQuerySchema = z.object({
  numeroDocumento: z.coerce
    .number({ message: 'Ingresá un número de documento.' })
    .int({ message: 'El documento debe ser un número entero.' })
    .positive({ message: 'Ingresá un documento válido.' }),
});

// La fecha se valida con formato AAAA-MM-DD; un rango imposible (p.ej. mes 13)
// lo rechaza Postgres al insertar.
const FECHA_NACIMIENTO = /^\d{4}-\d{2}-\d{2}$/;

const personaPacienteCamposSchema = z.object({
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

/**
 * Alta de paciente DNI-primero. Sin `idPersona` crea persona + ficha (sin
 * cuenta). Con `idPersona` vincula una persona existente: asegura la ficha y,
 * si la persona tiene cuenta sin rol PACIENTE, el service lo agrega.
 */
export const crearPacienteBodySchema = personaPacienteCamposSchema
  .extend({ idPersona: z.uuid().optional() })
  .superRefine((data, ctx) => {
    if (data.idPersona) return;
    const requeridos: Array<keyof typeof data> = [
      'nombre',
      'apellido',
      'numeroDocumento',
      'sexo',
    ];
    for (const campo of requeridos) {
      if (
        data[campo] === undefined ||
        data[campo] === null ||
        data[campo] === ''
      ) {
        ctx.addIssue({
          code: 'custom',
          message: 'Campo requerido para el alta de un paciente nuevo.',
          path: [campo],
        });
      }
    }
  });

/**
 * Edicion de la ficha: todo menos el documento, que es inmutable. Se exige al
 * menos un campo para no aceptar un PATCH vacio.
 */
export const actualizarPacienteBodySchema = z
  .object({
    nombre: z.string().trim().min(1).max(100).optional(),
    apellido: z.string().trim().min(1).max(100).optional(),
    fechaNacimiento: z
      .string()
      .regex(FECHA_NACIMIENTO, {
        message: 'La fecha debe tener formato AAAA-MM-DD.',
      })
      .nullish(),
    sexo: z.enum(['Masculino', 'Femenino', 'Otro']).optional(),
    telefono: z.string().trim().max(20).nullish(),
    email: z
      .string()
      .trim()
      .email({ message: 'Ingresá un email válido.' })
      .nullish(),
    domicilio: z.string().trim().max(255).nullish(),
    obraSocial: z.string().trim().max(100).nullish(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Enviá al menos un campo para actualizar.',
  });

export type ListarPacientesQuery = z.infer<typeof listarPacientesQuerySchema>;
export type PacienteIdParams = z.infer<typeof pacienteIdParamsSchema>;
export type CrearPacienteBody = z.infer<typeof crearPacienteBodySchema>;
export type ActualizarPacienteBody = z.infer<
  typeof actualizarPacienteBodySchema
>;

/**
 * Alta de persona desde recepción (sin usuario): pide al menos un dato de
 * contacto para poder avisarle del turno.
 */
export const crearPersonaBodySchema = personaPacienteCamposSchema.superRefine(
  (data, ctx) => {
    if (!data.telefono && !data.email) {
      ctx.addIssue({
        code: 'custom',
        message: 'Ingresá un teléfono o un email de contacto.',
        path: ['telefono'],
      });
    }
  },
);

export type CrearPersonaBody = z.infer<typeof crearPersonaBodySchema>;
export type DisponibilidadPacienteQuery = z.infer<
  typeof disponibilidadPacienteQuerySchema
>;
