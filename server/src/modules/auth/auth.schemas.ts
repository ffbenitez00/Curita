import { z } from 'zod';

const LETTERS_ONLY = /^[\p{L} ]+$/u;
const DIGITS_ONLY = /^\d+$/;
const PHONE_PATTERN = /^[\d\s+()-]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidBirthDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return false;
  }
  if (date.toISOString().slice(0, 10) !== value) {
    return false;
  }
  return date.getTime() <= Date.now();
}

export const numeroDocumentoSchema = z
  .string({ message: 'Ingresá tu número de documento.' })
  .trim()
  .regex(DIGITS_ONLY, {
    message: 'El número de documento debe contener solo dígitos.',
  })
  .transform((value) => Number(value))
  .refine((value) => Number.isSafeInteger(value) && value > 0, {
    message: 'El número de documento no es válido.',
  });

export const emailSchema = z
  .string({ message: 'Ingresá tu correo electrónico.' })
  .trim()
  .toLowerCase()
  .min(1, { message: 'Ingresá tu correo electrónico.' })
  .max(255, { message: 'Máximo 255 caracteres.' })
  .pipe(z.email({ message: 'Ingresá un correo válido.' }));

export const signUpSchema = z
  .object({
    nombre: z
      .string({ message: 'Ingresá tu nombre.' })
      .trim()
      .min(1, { message: 'Ingresá tu nombre.' })
      .max(100, { message: 'Máximo 100 caracteres.' })
      .regex(LETTERS_ONLY, {
        message: 'El nombre solo puede contener letras y espacios.',
      }),
    apellido: z
      .string({ message: 'Ingresá tu apellido.' })
      .trim()
      .min(1, { message: 'Ingresá tu apellido.' })
      .max(100, { message: 'Máximo 100 caracteres.' })
      .regex(LETTERS_ONLY, {
        message: 'El apellido solo puede contener letras y espacios.',
      }),
    numeroDocumento: numeroDocumentoSchema,
    fechaNacimiento: z
      .string({ message: 'Ingresá tu fecha de nacimiento.' })
      .trim()
      .refine(isValidBirthDate, {
        message: 'Ingresá una fecha válida (no puede ser futura).',
      }),
    sexo: z.enum(['Masculino', 'Femenino', 'Otro'], {
      message: 'Seleccioná una opción.',
    }),
    telefono: z
      .string({ message: 'Ingresá tu teléfono.' })
      .trim()
      .min(1, { message: 'Ingresá tu teléfono.' })
      .max(20, { message: 'Máximo 20 caracteres.' })
      .regex(PHONE_PATTERN, {
        message: 'El teléfono contiene caracteres inválidos.',
      }),
    domicilio: z
      .string({ message: 'Ingresá tu domicilio.' })
      .trim()
      .min(1, { message: 'Ingresá tu domicilio.' })
      .max(255, { message: 'Máximo 255 caracteres.' }),
    email: emailSchema,
    password: z
      .string({ message: 'Ingresá una contraseña.' })
      .min(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
      .max(128, {
        message: 'La contraseña no puede superar los 128 caracteres.',
      }),
    passwordConfirmation: z
      .string({ message: 'Confirmá tu contraseña.' })
      .min(1, { message: 'Confirmá tu contraseña.' }),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    message: 'Las contraseñas no coinciden.',
    path: ['passwordConfirmation'],
  });

export type SignUpInput = z.infer<typeof signUpSchema>;

export const availabilitySchema = z
  .object({
    numeroDocumento: numeroDocumentoSchema.optional(),
    // Segundo factor del onboarding: si coincide con la ficha de recepción,
    // el endpoint devuelve los datos editables para precargar el formulario.
    fechaNacimiento: z
      .string()
      .trim()
      .refine(isValidBirthDate, {
        message: 'Ingresá una fecha válida (no puede ser futura).',
      })
      .optional(),
    email: emailSchema.optional(),
  })
  .refine(
    (data) => data.numeroDocumento !== undefined || data.email !== undefined,
    {
      message: 'Enviá al menos un dato para verificar.',
      path: ['body'],
    },
  );

export type AvailabilityInput = z.infer<typeof availabilitySchema>;

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string({ message: 'Ingresá tu contraseña.' })
    .min(1, { message: 'Ingresá tu contraseña.' })
    .max(128, {
      message: 'La contraseña no puede superar los 128 caracteres.',
    }),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const cambiarPasswordSchema = z
  .object({
    passwordActual: z
      .string({ message: 'Ingresá tu contraseña actual.' })
      .min(1, { message: 'Ingresá tu contraseña actual.' })
      .max(128),
    passwordNuevo: z
      .string({ message: 'Ingresá la nueva contraseña.' })
      .min(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
      .max(128, {
        message: 'La contraseña no puede superar los 128 caracteres.',
      }),
    passwordConfirmacion: z
      .string({ message: 'Confirmá la nueva contraseña.' })
      .min(1, { message: 'Confirmá la nueva contraseña.' }),
  })
  .refine((data) => data.passwordNuevo === data.passwordConfirmacion, {
    message: 'Las contraseñas no coinciden.',
    path: ['passwordConfirmacion'],
  });

export const actualizarPerfilSchema = z.object({
  passwordActual: z
    .string({ message: 'Ingresá tu contraseña actual.' })
    .min(1, { message: 'Ingresá tu contraseña actual.' })
    .max(128),
  // Reusa `emailSchema` para que el perfil acepte el mismo input que el alta y
  // el inicio de sesion: con espacios alrededor y en cualquier caja.
  email: emailSchema.optional().or(z.literal('')),
  telefono: z.string().trim().max(20).optional().or(z.literal('')),
  // Solo para cuentas con rol PACIENTE. `null` limpia la obra social; el
  // servidor decide si el rol habilita este campo, nunca el cliente.
  obraSocial: z.string().trim().max(100).nullish(),
});

export type CambiarPasswordInput = z.infer<typeof cambiarPasswordSchema>;
export type ActualizarPerfilInput = z.infer<typeof actualizarPerfilSchema>;

/**
 * Alta autoservicio del rol `PACIENTE` para una cuenta que ya existe (por
 * ejemplo, un médico que también quiere usar el portal del paciente). Exige
 * sesión iniciada y confirmar el DNI de la propia cuenta.
 */
export const agregarPacienteSchema = z.object({
  numeroDocumento: numeroDocumentoSchema,
});

export type AgregarPacienteInput = z.infer<typeof agregarPacienteSchema>;
