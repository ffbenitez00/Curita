import { apiFetch } from '@/lib/http';
import type { ListarHospitalesResponse } from '@/types/hospital';

export function listar(): Promise<ListarHospitalesResponse> {
  return apiFetch<ListarHospitalesResponse>('/hospitales?porPagina=100');
}