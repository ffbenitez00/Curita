import { apiFetch } from '@/lib/http';
import type {
  AvailabilityRequest,
  AvailabilityResponse,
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
