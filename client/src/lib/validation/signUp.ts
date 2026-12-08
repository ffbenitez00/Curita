import type { AccessData, FieldErrors, PersonalData } from '@/types/auth';

const LETTERS_ONLY = /^[\p{L} ]+$/u;
const DIGITS_ONLY = /^\d+$/;
const PHONE_PATTERN = /^[\d\s+()-]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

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

export function validatePersonalData(
  values: PersonalData,
): FieldErrors<PersonalData> {
  const errors: FieldErrors<PersonalData> = {};

  if (!values.nombre.trim()) {
    errors.nombre = 'Ingresá tu nombre.';
  } else if (values.nombre.trim().length > 100) {
    errors.nombre = 'Máximo 100 caracteres.';
  } else if (!LETTERS_ONLY.test(values.nombre.trim())) {
    errors.nombre = 'El nombre solo puede contener letras y espacios.';
  }

  if (!values.apellido.trim()) {
    errors.apellido = 'Ingresá tu apellido.';
  } else if (values.apellido.trim().length > 100) {
    errors.apellido = 'Máximo 100 caracteres.';
  } else if (!LETTERS_ONLY.test(values.apellido.trim())) {
    errors.apellido = 'El apellido solo puede contener letras y espacios.';
  }

  if (!DIGITS_ONLY.test(values.numeroDocumento.trim())) {
    errors.numeroDocumento =
      'El número de documento debe contener solo dígitos.';
  } else if (values.numeroDocumento.trim().length !== 8) {
    errors.numeroDocumento = 'El número de documento debe tener 8 dígitos.';
  } else if (!Number.isSafeInteger(Number(values.numeroDocumento))) {
    errors.numeroDocumento = 'El número de documento no es válido.';
  }

  if (!values.fechaNacimiento.trim()) {
    errors.fechaNacimiento = 'Ingresá tu fecha de nacimiento.';
  } else if (!isValidBirthDate(values.fechaNacimiento.trim())) {
    errors.fechaNacimiento = 'Ingresá una fecha válida (no puede ser futura).';
  }

  if (!values.sexo) {
    errors.sexo = 'Seleccioná una opción.';
  }

  if (!values.telefono.trim()) {
    errors.telefono = 'Ingresá tu teléfono.';
  } else if (values.telefono.trim().length > 20) {
    errors.telefono = 'Máximo 20 caracteres.';
  } else if (!PHONE_PATTERN.test(values.telefono.trim())) {
    errors.telefono = 'El teléfono contiene caracteres inválidos.';
  }

  if (!values.domicilio.trim()) {
    errors.domicilio = 'Ingresá tu domicilio.';
  } else if (values.domicilio.trim().length > 255) {
    errors.domicilio = 'Máximo 255 caracteres.';
  }

  return errors;
}

export function validateAccessData(
  values: AccessData,
): FieldErrors<AccessData> {
  const errors: FieldErrors<AccessData> = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = 'Ingresá tu correo electrónico.';
  } else if (email.length > 255) {
    errors.email = 'Máximo 255 caracteres.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Ingresá un correo válido.';
  }

  if (values.password.length < 8) {
    errors.password = 'La contraseña debe tener al menos 8 caracteres.';
  } else if (values.password.length > 128) {
    errors.password = 'La contraseña no puede superar los 128 caracteres.';
  }

  if (values.passwordConfirmation !== values.password) {
    errors.passwordConfirmation = 'Las contraseñas no coinciden.';
  }

  return errors;
}
