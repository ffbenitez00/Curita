import { useMutation } from '@tanstack/react-query';

import { signIn } from '@/services/auth.service';
import type { SignInRequest, SignInResponse } from '@/types/auth';

export function useSignIn() {
  return useMutation<SignInResponse, Error, SignInRequest>({
    mutationFn: signIn,
  });
}
