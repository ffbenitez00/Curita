import { apiFetch } from '@/lib/http';
import type {
  CatalogoRutasIA,
  ConsultarAsistenteInput,
  RedactarObservacionInput,
  ResumenClinicoInput,
  RespuestaAsistente,
  RespuestaImagenLote,
  RespuestaRedaccion,
  RespuestaResumen,
} from '@/types/ia';

/** Catálogo de enlaces y formularios: el servidor ya lo filtró por permisos. */
export function getRutasIA(): Promise<CatalogoRutasIA> {
  return apiFetch<CatalogoRutasIA>('/ia/rutas');
}

export function consultarAsistente(
  input: ConsultarAsistenteInput,
): Promise<RespuestaAsistente> {
  return apiFetch<RespuestaAsistente>('/ia/asistente', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/** Redacción de observaciones: propuesta aparte, sin escritura en la API. */
export function redactarObservacion(
  input: RedactarObservacionInput,
): Promise<RespuestaRedaccion> {
  return apiFetch<RespuestaRedaccion>('/ia/redaccion', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/**
 * Lectura de imagen de lote. El hospital viaja como campo para que el servidor
 * repita los gates de `POST /lotes`; la imagen no se persistió ni se muestra.
 */
export function leerImagenLote(
  archivo: File,
  hospitalId: string,
): Promise<RespuestaImagenLote> {
  const body = new FormData();
  body.append('hospitalId', hospitalId);
  body.append('imagen', archivo, archivo.name);
  return apiFetch<RespuestaImagenLote>('/ia/lotes/imagen', {
    method: 'POST',
    body,
  });
}

/**
 * Resumen clínico del paciente. El servidor resuelve el historial y el gate de
 * recepción; el cliente solo identifica al paciente y el hospital activo.
 */
export function resumirHistorial(
  input: ResumenClinicoInput,
): Promise<RespuestaResumen> {
  return apiFetch<RespuestaResumen>('/ia/resumen', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
