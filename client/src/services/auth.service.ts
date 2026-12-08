import { apiFetch } from '@/lib/http';
import type {
  ActualizarPerfilRequest,
  AvailabilityRequest,
  AvailabilityResponse,
  CambiarPasswordRequest,
  Session,
  SignInRequest,
  SignInResponse,
  SignUpRequest,
  SignUpResponse,
} from '@/types/auth';

export function signUp(payload: SignUpRequest): Promise<SignUpResponse> {
  return apiFetch<SignUpResponse>('/auth/sign-up', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function checkAvailability(
  payload: AvailabilityRequest,
): Promise<AvailabilityResponse> {
  return apiFetch<AvailabilityResponse>('/auth/availability', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function signIn(payload: SignInRequest): Promise<SignInResponse> {
  return apiFetch<SignInResponse>('/auth/sign-in', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getMe(): Promise<Session> {
  return apiFetch<Session>('/auth/me');
}

/**
 * Cambia la contraseña. Es el único endpoint que baja `must_change_password`,
 * asi que quien lo llama tiene que invalidar `['auth','me']`.
 */
export function cambiarPassword(
  payload: CambiarPasswordRequest,
): Promise<void> {
  return apiFetch<void>('/auth/password', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Edita los datos propios de contacto. No toca la contraseña. */
export function actualizarPerfil(
  payload: ActualizarPerfilRequest,
): Promise<void> {
  return apiFetch<void>('/auth/perfil', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Alta autoservicio del rol PACIENTE para la cuenta autenticada. */
export function agregarPaciente(numeroDocumento: string): Promise<void> {
  return apiFetch<void>('/auth/paciente', {
    method: 'POST',
    body: JSON.stringify({ numeroDocumento }),
  });
}
