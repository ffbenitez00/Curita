import { useQuery } from '@tanstack/react-query';

import { getDashboardResumen } from '@/services/dashboard.service';
import type { DashboardResumen } from '@/types/dashboard';

export function useDashboardResumen() {
  return useQuery<DashboardResumen, Error>({
    queryKey: ['dashboard', 'resumen'],
    queryFn: getDashboardResumen,
    retry: false,
  });
}
