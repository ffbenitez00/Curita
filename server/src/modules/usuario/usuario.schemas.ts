import { z } from 'zod';

import { ROLES } from '../rol/rol.constants.js';
import { ROLES_PROFESIONALES, esRolProfesional } from '../rol/rol.jerarquia.js';

const FECHA_NACIMIENTO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Roles de seguridad que se pueden gestionar desde el modulo de usuarios.
 * `PACIENTE` es global: lo puede otorgar el sign-up, el alta administrativa de
 * pacientes y cualquier actor con jerarquía suficiente.
 */
export const ROLES_ASIGNABLES = [
  ROLES.SUPER_ADMIN,
  ROLES.HOSPITAL_ADMIN,
  ROLES.MEDICO,
  ROLES.ENFERMERO,
  ROLES.FARMACEUTA,
  ROLES.RECEPCIONISTA,
  ROLES.AUDITOR,
  ROLES.PACIENTE,
] as const;

export type RolAsignable = (typeof ROLES_ASIGNABLES)[number];

/** Roles profesionales usados para cancelar turnos al deshabilitar una cuenta. */
export { ROLES_PROFESIONALES };

export type RolProfesional = (typeof ROLES_PROFESIONALES)[number];

export const ROLES_ADMINISTRATIVOS = [
  ROLES.SUPER_ADMIN,
  ROLES.HOSPITAL_ADMIN,
] as const;

export const ROLES_GLOBALES = [ROLES.SUPER_ADMIN, ROLES.PACIENTE] as const;

/** Documento por query string para los chequeos DNI-primero. */
export const documentoQuerySchema = z.coerce
  .number({ message: 'Ingresá un número de documento.' })
  .int({ message: 'El documento debe ser un número entero.' })
  .positive({ message: 'Ingresá un documento válido.' });

/** Columnas ordenables del listado de usuarios. */
export const ORDEN_USUARIOS = [
  'apellido',
  'nombre',
  'documento',
  'email',
  'estado',
  'roles',
  'hospitales',
] as const;

export const listarUsuariosQuerySchema = z.object({
  hospitalId: z.uuid({ message: 'El hospitalId no es valido.' }).optional(),
  q: z.string().trim().optional(),
  rol: z.enum(ROLES_ASIGNABLES).optional(),
  estado: z.enum(['activos', 'bajas', 'todos']).default('activos'),
  orden: z.enum(ORDEN_USUARIOS).optional(),
  direccion: z.enum(['asc', 'desc']).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

const rolAsignacionSchema = z.object({
  rol: z.enum(ROLES_ASIGNABLES),
  idHospital: z.uuid().nullable().optional(),
  /** Obligatoria para roles profesionales (médico/enfermero/farmacéuta). */
  numeroMatricula: z
    .string()
    .trim()
    .min(1, { message: 'Ingresá el número de matrícula.' })
    .max(20, { message: 'Máximo 20 caracteres.' })
    .optional(),
  /** Solo aplica a médicos. */
  idEspecialidades: z.array(z.uuid()).max(50).optional(),
});

const rolInicialSchema = rolAsignacionSchema;

export const crearUsuarioBodySchema = z
  .object({
    // Datos de persona
    nombre: z
      .string({ message: 'Ingresa el nombre.' })
      .trim()
      .min(1, { message: 'Ingresa el nombre.' })
      .max(100),
    apellido: z
      .string({ message: 'Ingresa el apellido.' })
      .trim()
      .min(1, { message: 'Ingresa el apellido.' })
      .max(100),
    numeroDocumento: z
      .string({ message: 'Ingresa el numero de documento.' })
      .trim()
      .min(1, { message: 'Ingresa el numero de documento.' }),
    fechaNacimiento: z
      .string({ message: 'Ingresa la fecha de nacimiento.' })
      .optional(),
    sexo: z.enum(['Masculino', 'Femenino', 'Otro'], {
      message: 'Selecciona un sexo valido.',
    }),
    telefono: z.string().trim().optional(),
    email: z
      .string({ message: 'Ingresa el email.' })
      .email({ message: 'Email invalido.' }),
    domicilio: z.string().trim().optional(),

    // Credenciales
    password: z
      .string({ message: 'Ingresa la contrasena.' })
      .min(6, { message: 'Minimo 6 caracteres.' }),
    passwordConfirmacion: z.string({
      message: 'Confirma la contrasena.',
    }),

    // Rol de seguridad inicial. El service decide si es obligatorio:
    // HOSPITAL_ADMIN debe crear la cuenta ya vinculada a su hospital.
    rolInicial: rolInicialSchema.optional(),
    // Alta con múltiples roles. Es excluyente con `rolInicial`.
    roles: z.array(rolAsignacionSchema).max(8).optional(),

    // Confirmacion para vincular el usuario a una persona preexistente sin
    // cuenta (creada por recepcion). Sin el flag el alta responde 409
    // `PERSONA_SIN_USUARIO`.
    reutilizarPersona: z.boolean().optional(),
  })
  .refine((data) => data.password === data.passwordConfirmacion, {
    message: 'Las contrasenas no coinciden.',
    path: ['passwordConfirmacion'],
  })
  .superRefine((data, ctx) => {
    if (data.roles?.length && data.rolInicial) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enviá roles o rolInicial, no ambos.',
        path: ['roles'],
      });
    }

    const roles = [
      ...(data.roles ?? []),
      ...(data.rolInicial ? [data.rolInicial] : []),
    ];
    for (const [indice, asignacion] of roles.entries()) {
      if (esRolProfesional(asignacion.rol) && !asignacion.numeroMatricula) {
        ctx.addIssue({
          code: 'custom',
          message: `El rol ${asignacion.rol} requiere matrícula.`,
          path: data.roles?.length
            ? ['roles', indice, 'numeroMatricula']
            : ['rolInicial', 'numeroMatricula'],
        });
      }
      if (
        asignacion.rol !== ROLES.MEDICO &&
        (asignacion.idEspecialidades?.length ?? 0) > 0
      ) {
        ctx.addIssue({
          code: 'custom',
          message: 'Solo los médicos pueden tener especialidades.',
          path: data.roles?.length
            ? ['roles', indice, 'idEspecialidades']
            : ['rolInicial', 'idEspecialidades'],
        });
      }
    }
  });

export const actualizarUsuarioBodySchema = z
  .object({
    nombre: z.string().trim().min(1).max(100).optional(),
    apellido: z.string().trim().min(1).max(100).optional(),
    fechaNacimiento: z
      .string()
      .regex(FECHA_NACIMIENTO, {
        message: 'La fecha debe tener formato AAAA-MM-DD.',
      })
      .nullish(),
    sexo: z
      .enum(['Masculino', 'Femenino', 'Otro'], {
        message: 'Selecciona un sexo valido.',
      })
      .optional(),
    telefono: z.string().trim().optional(),
    email: z.string().email().optional(),
    domicilio: z.string().trim().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Debe enviar al menos un campo para actualizar.',
  });

export const resetPasswordUsuarioBodySchema = z
  .object({
    password: z
      .string({ message: 'Ingresa la contrasena temporal.' })
      .min(6, { message: 'Minimo 6 caracteres.' }),
    passwordConfirmacion: z.string({
      message: 'Confirma la contrasena temporal.',
    }),
  })
  .refine((data) => data.password === data.passwordConfirmacion, {
    message: 'Las contrasenas no coinciden.',
    path: ['passwordConfirmacion'],
  });

export const agregarRolBodySchema = rolAsignacionSchema;

export const disponibilidadUsuarioQuerySchema = z.object({
  numeroDocumento: documentoQuerySchema,
});

export const usuarioIdParamsSchema = z.object({ id: z.uuid() });
export const usuarioRolParamsSchema = z.object({
  id: z.uuid(),
  idAsignacion: z.uuid(),
});

export type ListarUsuariosQuery = z.infer<typeof listarUsuariosQuerySchema>;
export type CrearUsuarioBody = z.infer<typeof crearUsuarioBodySchema>;
export type ActualizarUsuarioBody = z.infer<typeof actualizarUsuarioBodySchema>;
export type ResetPasswordUsuarioBody = z.infer<
  typeof resetPasswordUsuarioBodySchema
>;
export type AgregarRolBody = z.infer<typeof agregarRolBodySchema>;
export type RolAsignacionBody = z.infer<typeof rolAsignacionSchema>;
export type DisponibilidadUsuarioQuery = z.infer<
  typeof disponibilidadUsuarioQuerySchema
>;
export type UsuarioIdParams = z.infer<typeof usuarioIdParamsSchema>;
export type UsuarioRolParams = z.infer<typeof usuarioRolParamsSchema>;
