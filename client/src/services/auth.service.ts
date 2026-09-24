import { apiFetch } from '@/lib/http';
import type { SignUpRequest, SignUpResponse } from '@/types/auth';

export function signUp(payload: SignUpRequest): Promise<SignUpResponse> {
  return apiFetch<SignUpResponse>('/auth/sign-up', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
