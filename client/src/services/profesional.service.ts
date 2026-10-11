import { apiFetch } from '@/lib/http';
import type {
  AsignarEspecialidadRequest,
  Especialidad,
} from '@/types/profesional';

/** Catálogo de especialidades: `profesionales.ver`. */
export function listarEspecialidades(): Promise<Especialidad[]> {
  return apiFetch<Especialidad[]>('/especialidades');
}

/** Asigna una especialidad a un médico: `POST /profesionales/:idPersona/especialidades`. */
export function asignarEspecialidad(
  idPersona: string,
  payload: AsignarEspecialidadRequest,
): Promise<{ idPersona: string; idEspecialidad: string; estado: string }> {
  return apiFetch(`/profesionales/${idPersona}/especialidades`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
