import { z } from 'zod';

import { ROLES } from '../rol/rol.constants.js';

/**
 * Roles que se pueden asignar via API.
 * SUPER_ADMIN y PACIENTE estan excluidos intencionalmente.
 */
export const ROLES_ASIGNABLES = [
  ROLES.HOSPITAL_ADMIN,
  ROLES.MEDICO,
  ROLES.ENFERMERO,
  ROLES.FARMACEUTA,
  ROLES.RECEPCIONISTA,
  ROLES.AUDITOR,
] as const;

export type RolAsignable = (typeof ROLES_ASIGNABLES)[number];

export const ROLES_PROFESIONALES = [
  ROLES.MEDICO,
  ROLES.ENFERMERO,
  ROLES.FARMACEUTA,
] as const;

export type RolProfesional = (typeof ROLES_PROFESIONALES)[number];

/** Matricula propia de cada rol profesional seleccionado en el alta. */
export type MatriculasPorRol = Partial<Record<RolProfesional, string>>;

const ETIQUETAS_PROFESION: Record<RolProfesional, string> = {
  [ROLES.MEDICO]: 'médico',
  [ROLES.ENFERMERO]: 'enfermero',
  [ROLES.FARMACEUTA]: 'farmacéutico',
};

export const listarUsuariosQuerySchema = z.object({
  hospitalId: z.uuid({ message: 'El hospitalId es requerido.' }),
  q: z.string().trim().optional(),
  rol: z.enum(ROLES_ASIGNABLES).optional(),
  estado: z.enum(['activos', 'bajas', 'todos']).default('activos'),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const crearUsuarioBodySchema = z
  .object({
    // Datos de persona
    nombre: z
      .string({ message: 'Ingresá el nombre.' })
      .trim()
      .min(1, { message: 'Ingresá el nombre.' })
      .max(100),
    apellido: z
      .string({ message: 'Ingresá el apellido.' })
      .trim()
      .min(1, { message: 'Ingresá el apellido.' })
      .max(100),
    numeroDocumento: z
      .string({ message: 'Ingresá el número de documento.' })
      .trim()
      .min(1, { message: 'Ingresá el número de documento.' }),
    fechaNacimiento: z
      .string({ message: 'Ingresá la fecha de nacimiento.' })
      .optional(),
    sexo: z.enum(['Masculino', 'Femenino', 'Otro'], {
      message: 'Seleccioná un sexo válido.',
    }),
    telefono: z.string().trim().optional(),
    email: z
      .string({ message: 'Ingresá el email.' })
      .email({ message: 'Email inválido.' }),
    domicilio: z.string().trim().optional(),

    // Credenciales
    password: z
      .string({ message: 'Ingresá la contraseña.' })
      .min(6, { message: 'Mínimo 6 caracteres.' }),
    passwordConfirmacion: z.string({ message: 'Confirmá la contraseña.' }),

    // Roles y datos profesionales. Cada rol profesional lleva su propia
    // matricula: una persona puede ser, por ejemplo, medico y farmaceutico.
    roles: z
      .array(z.enum(ROLES_ASIGNABLES))
      .min(1, { message: 'Seleccioná al menos un rol.' }),
    matriculas: z
      .object({
        [ROLES.MEDICO]: z.string().trim().optional(),
        [ROLES.ENFERMERO]: z.string().trim().optional(),
        [ROLES.FARMACEUTA]: z.string().trim().optional(),
      })
      .optional(),
  })
  .refine((data) => data.password === data.passwordConfirmacion, {
    message: 'Las contraseñas no coinciden.',
    path: ['passwordConfirmacion'],
  })
  .superRefine((data, ctx) => {
    for (const rol of ROLES_PROFESIONALES) {
      if (!data.roles.includes(rol)) continue;
      if ((data.matriculas?.[rol]?.trim().length ?? 0) === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['matriculas', rol],
          message: `Ingresá la matrícula de ${ETIQUETAS_PROFESION[rol]}.`,
        });
      }
    }
  });

export const actualizarUsuarioBodySchema = z
  .object({
    nombre: z.string().trim().min(1).max(100).optional(),
    apellido: z.string().trim().min(1).max(100).optional(),
    telefono: z.string().trim().optional(),
    email: z.string().email().optional(),
    domicilio: z.string().trim().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debe enviar al menos un campo para actualizar.',
  });

export const agregarRolBodySchema = z.object({
  rol: z.enum(ROLES_ASIGNABLES),
  numeroMatricula: z.string().trim().optional(),
});

export const usuarioIdParamsSchema = z.object({ id: z.uuid() });
export const usuarioRolParamsSchema = z.object({
  id: z.uuid(),
  idRol: z.enum(ROLES_ASIGNABLES),
});

export type ListarUsuariosQuery = z.infer<typeof listarUsuariosQuerySchema>;
export type CrearUsuarioBody = z.infer<typeof crearUsuarioBodySchema>;
export type ActualizarUsuarioBody = z.infer<typeof actualizarUsuarioBodySchema>;
export type AgregarRolBody = z.infer<typeof agregarRolBodySchema>;
export type UsuarioIdParams = z.infer<typeof usuarioIdParamsSchema>;
export type UsuarioRolParams = z.infer<typeof usuarioRolParamsSchema>;
