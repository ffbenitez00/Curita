import { apiFetch } from '@/lib/http';
import type {
  AgregarContraindicadoConRequest,
  AgregarContraindicadoEnRequest,
  Condicion,
  CrearCondicionRequest,
  EditarCondicionRequest,
} from '@/types/condicion';

/**
 * Catálogo global de condiciones: no viaja `hospitalId`. La autorización la
 * resuelve el server por permiso (`condiciones.ver` para leer,
 * `condiciones.gestionar` para escribir).
 */
export function listar(): Promise<Condicion[]> {
  return apiFetch<Condicion[]>('/condiciones');
}

export function crear(payload: CrearCondicionRequest): Promise<{ id: string }> {
  return apiFetch<{ id: string }>('/condiciones', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function editar(
  id: string,
  payload: EditarCondicionRequest,
): Promise<void> {
  return apiFetch<void>(`/condiciones/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

/** Baja lógica: el nombre queda libre para reutilizarse. */
export function darDeBaja(id: string): Promise<void> {
  return apiFetch<void>(`/condiciones/${id}`, { method: 'DELETE' });
}

export function agregarContraindicacionEn(
  idCondicion: string,
  payload: AgregarContraindicadoEnRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(
    `/condiciones/${idCondicion}/contraindicados`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

/** `idContraindicado` es el fármaco vinculado (par activo único). */
export function quitarContraindicacionEn(
  idCondicion: string,
  idContraindicado: string,
): Promise<void> {
  return apiFetch<void>(
    `/condiciones/${idCondicion}/contraindicados/${idContraindicado}`,
    { method: 'DELETE' },
  );
}

export function agregarContraindicacionCon(
  idFarmaco: string,
  payload: AgregarContraindicadoConRequest,
): Promise<{ id: string }> {
  return apiFetch<{ id: string }>(`/farmacos/${idFarmaco}/contraindicados`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function quitarContraindicacionCon(
  idFarmaco: string,
  idRelacionado: string,
): Promise<void> {
  return apiFetch<void>(
    `/farmacos/${idFarmaco}/contraindicados/${idRelacionado}`,
    { method: 'DELETE' },
  );
}
