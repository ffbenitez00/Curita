import { z } from 'zod';

const SOLO_LETRAS = /^[\p{L} ]+$/u;
const SOLO_DIGITOS = /^\d+$/;
const TELEFONO = /^[\d\s+()-]+$/;
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

function esFechaNacimientoValida(value: string): boolean {
  if (!FORMATO_FECHA.test(value)) {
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

export const signUpSchema = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(1, { message: 'Ingresá tu nombre.' })
      .max(100, { message: 'Máximo 100 caracteres.' })
      .regex(SOLO_LETRAS, {
        message: 'El nombre solo puede contener letras y espacios.',
      }),
    apellido: z
      .string()
      .trim()
      .min(1, { message: 'Ingresá tu apellido.' })
      .max(100, { message: 'Máximo 100 caracteres.' })
      .regex(SOLO_LETRAS, {
        message: 'El apellido solo puede contener letras y espacios.',
      }),
    numeroDocumento: z
      .string()
      .trim()
      .regex(SOLO_DIGITOS, {
        message: 'El número de documento debe contener solo dígitos.',
      })
      .transform((value) => Number(value))
      .refine((value) => Number.isSafeInteger(value) && value > 0, {
        message: 'El número de documento no es válido.',
      }),
    fechaNacimiento: z.string().trim().refine(esFechaNacimientoValida, {
      message: 'Ingresá una fecha válida (no puede ser futura).',
    }),
    sexo: z.enum(['Masculino', 'Femenino', 'Otro'], {
      message: 'Seleccioná una opción.',
    }),
    telefono: z
      .string()
      .trim()
      .min(1, { message: 'Ingresá tu teléfono.' })
      .max(20, { message: 'Máximo 20 caracteres.' })
      .regex(TELEFONO, {
        message: 'El teléfono contiene caracteres inválidos.',
      }),
    domicilio: z
      .string()
      .trim()
      .min(1, { message: 'Ingresá tu domicilio.' })
      .max(255, { message: 'Máximo 255 caracteres.' }),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, { message: 'Ingresá tu correo electrónico.' })
      .max(255, { message: 'Máximo 255 caracteres.' })
      .pipe(z.email({ message: 'Ingresá un correo válido.' })),
    password: z
      .string()
      .min(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
      .max(128, {
        message: 'La contraseña no puede superar los 128 caracteres.',
      }),
    passwordConfirmation: z.string(),
  })
  .refine((data) => data.password === data.passwordConfirmation, {
    message: 'Las contraseñas no coinciden.',
    path: ['passwordConfirmation'],
  });

export type SignUpInput = z.infer<typeof signUpSchema>;
