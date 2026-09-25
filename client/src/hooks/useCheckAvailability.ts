import { useMutation } from '@tanstack/react-query';

import { checkAvailability } from '@/services/auth.service';
import type { AvailabilityRequest, AvailabilityResponse } from '@/types/auth';

export function useCheckAvailability() {
  return useMutation<AvailabilityResponse, Error, AvailabilityRequest>({
    mutationFn: checkAvailability,
  });
}
