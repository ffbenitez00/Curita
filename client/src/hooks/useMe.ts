import { useQuery } from '@tanstack/react-query';

import { getMe } from '@/services/auth.service';
import type { Session } from '@/types/auth';

export function useMe(enabled: boolean) {
  return useQuery<Session, Error>({
    queryKey: ['auth', 'me'],
    queryFn: getMe,
    enabled,
    retry: false,
  });
}
