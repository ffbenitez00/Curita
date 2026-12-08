import { z } from 'zod';

export const profesionalIdParamsSchema = z.object({ idPersona: z.uuid() });

export const especialidadParamsSchema = z.object({
  idPersona: z.uuid(),
  idEspecialidad: z.uuid(),
});

export const especialidadHospitalQuerySchema = z.object({
  idHospital: z.uuid().optional(),
});

export type EspecialidadHospitalQuery = z.infer<
  typeof especialidadHospitalQuerySchema
>;

/** Columnas ordenables del listado de profesionales. */
export const ORDEN_PROFESIONALES = [
  'apellido',
  'nombre',
  'tipo',
  'especialidades',
] as const;

export const listarProfesionalesQuerySchema = z.object({
  idEspecialidad: z.uuid().optional(),
  /** Hospital del directorio. Un actor no global queda forzado a su hospital activo. */
  idHospital: z.uuid().optional(),
  soloActivos: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value !== 'false'),
  orden: z.enum(ORDEN_PROFESIONALES).optional(),
  direccion: z.enum(['asc', 'desc']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const registrarMedicoBodySchema = z.object({
  idPersona: z.uuid(),
  numeroMatricula: z
    .string({ message: 'Ingresá el número de matrícula.' })
    .trim()
    .min(1, { message: 'Ingresá el número de matrícula.' })
    .max(20, { message: 'Máximo 20 caracteres.' }),
  idEspecialidades: z.array(z.uuid()).default([]),
});

// Enfermeros y farmacéutas se registran con la misma forma: la diferencia esta
// en la tabla de subtipo donde cae la matricula.
export const registrarEnfermeroBodySchema = registrarMedicoBodySchema;
export const registrarFarmaceutaBodySchema = registrarMedicoBodySchema;

export const asignarEspecialidadBodySchema = z.object({
  idEspecialidad: z.uuid(),
  /** Hospital en alcance: el server revalida que el médico tenga rol activo ahí. */
  idHospital: z.uuid().optional(),
});

export const crearEspecialidadBodySchema = z.object({
  nombre: z
    .string({ message: 'Ingresá el nombre de la especialidad.' })
    .trim()
    .min(1, { message: 'Ingresá el nombre de la especialidad.' })
    .max(100, { message: 'Máximo 100 caracteres.' }),
  descripcion: z.string().trim().max(255).optional(),
});

export type ListarProfesionalesQuery = z.infer<
  typeof listarProfesionalesQuerySchema
>;
export type RegistrarMedicoBody = z.infer<typeof registrarMedicoBodySchema>;
export type AsignarEspecialidadBody = z.infer<
  typeof asignarEspecialidadBodySchema
>;
export type CrearEspecialidadBody = z.infer<typeof crearEspecialidadBodySchema>;

export const disponibilidadProfesionalQuerySchema = z.object({
  numeroDocumento: z.coerce
    .number({ message: 'Ingresá un número de documento.' })
    .int({ message: 'El documento debe ser un número entero.' })
    .positive({ message: 'Ingresá un documento válido.' }),
});

export type DisponibilidadProfesionalQuery = z.infer<
  typeof disponibilidadProfesionalQuerySchema
>;

const SUBTIPOS_PROFESIONALES = ['medico', 'enfermero', 'farmaceuta'] as const;

/**
 * Alta DNI-primero de profesional en un hospital. Puede crear persona+cuenta,
 * crear cuenta sobre persona existente, o agregar rol/subtipo a cuenta existente.
 */
export const crearProfesionalBodySchema = z
  .object({
    idPersona: z.uuid().optional(),
    nombre: z.string().trim().min(1).max(100).optional(),
    apellido: z.string().trim().min(1).max(100).optional(),
    numeroDocumento: z.coerce.number().int().positive().optional(),
    fechaNacimiento: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullish(),
    sexo: z.enum(['Masculino', 'Femenino', 'Otro']).optional(),
    telefono: z.string().trim().max(20).nullish(),
    email: z.string().trim().email().max(255).nullish(),
    domicilio: z.string().trim().max(255).nullish(),
    password: z.string().min(6).max(128).optional(),
    passwordConfirmacion: z.string().min(6).max(128).optional(),
    subtipo: z.enum(SUBTIPOS_PROFESIONALES),
    numeroMatricula: z.string().trim().min(1).max(20),
    idEspecialidades: z.array(z.uuid()).max(50).default([]),
    idHospital: z.uuid().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.idPersona) {
      const requeridos = [
        'nombre',
        'apellido',
        'numeroDocumento',
        'sexo',
        'email',
        'password',
        'passwordConfirmacion',
      ] as const;
      for (const campo of requeridos) {
        if (!data[campo]) {
          ctx.addIssue({
            code: 'custom',
            message: 'Campo requerido para el alta de una persona nueva.',
            path: [campo],
          });
        }
      }
      if (
        data.password &&
        data.passwordConfirmacion &&
        data.password !== data.passwordConfirmacion
      ) {
        ctx.addIssue({
          code: 'custom',
          message: 'Las contraseñas no coinciden.',
          path: ['passwordConfirmacion'],
        });
      }
    }
    if (data.subtipo !== 'medico' && data.idEspecialidades.length > 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Solo los médicos pueden tener especialidades.',
        path: ['idEspecialidades'],
      });
    }
  });

export type CrearProfesionalBody = z.infer<typeof crearProfesionalBodySchema>;
