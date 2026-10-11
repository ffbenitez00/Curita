import { useQuery } from '@tanstack/react-query';

import { getDashboardResumen } from '@/services/dashboard.service';
import type { DashboardResumen } from '@/types/dashboard';

/**
 * Resumen general /dashboard/resumen. `enabled = false` lo desactiva para las
 * vistas que no lo pueden ver (el server lo protege con `dashboardRequireRole`
 * = SUPER_ADMIN global) y evita el 403 en cada visita.
 */
export function useDashboardResumen(enabled = true) {
  return useQuery<DashboardResumen, Error>({
    queryKey: ['dashboard', 'resumen'],
    queryFn: getDashboardResumen,
    retry: false,
    enabled,
    // Resumen de sistema: 5 minutos de frescura evita refetches en cada visita
    // (y permite seedear el cache en las stories).
    staleTime: 5 * 60 * 1000,
  });
}
