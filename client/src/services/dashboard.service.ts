import { apiFetch } from '@/lib/http';
import type { DashboardResumen } from '@/types/dashboard';

export function getDashboardResumen(): Promise<DashboardResumen> {
  return apiFetch<DashboardResumen>('/dashboard/resumen');
}
