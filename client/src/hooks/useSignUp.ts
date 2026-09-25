import { useMutation } from '@tanstack/react-query';

import { signUp } from '@/services/auth.service';
import type { SignUpRequest, SignUpResponse } from '@/types/auth';

export function useSignUp() {
  return useMutation<SignUpResponse, Error, SignUpRequest>({
    mutationFn: signUp,
  });
}
