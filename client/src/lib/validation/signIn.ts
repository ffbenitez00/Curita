import { EMAIL_PATTERN } from '@/lib/validation/signUp';
import type { FieldErrors, SignInRequest } from '@/types/auth';

export function validateSignIn(
  values: SignInRequest,
): FieldErrors<SignInRequest> {
  const errors: FieldErrors<SignInRequest> = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = 'Ingresá tu correo electrónico.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Ingresá un correo válido.';
  }

  if (!values.password) {
    errors.password = 'Ingresá tu contraseña.';
  }

  return errors;
}
