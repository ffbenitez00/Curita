import type { AdjuntoEstudio, EstadoEstudio } from '@/types/estudio';

export const ETIQUETAS_ESTADO_ESTUDIO: Record<EstadoEstudio, string> = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  aceptado: 'Aceptado',
  rechazado: 'Rechazado',
};

export function etiquetaEstadoEstudio(estado: EstadoEstudio | null): string {
  return estado ? ETIQUETAS_ESTADO_ESTUDIO[estado] : 'Sin estado';
}

/** Clases del chip de estado, alineadas con la paleta del dashboard. */
export function estiloEstadoEstudio(estado: EstadoEstudio | null): string {
  switch (estado) {
    case 'pendiente':
      return 'bg-amber-50 text-amber-800';
    case 'en_revision':
      return 'bg-sky-50 text-sky-700';
    case 'aceptado':
      return 'bg-emerald-50 text-emerald-700';
    case 'rechazado':
      return 'bg-red-50 text-red-700';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}

/**
 * Estados a los que se puede pasar desde el vigente. `pendiente` solo inicia
 * la revision; `en_revision` termina en aceptado o rechazado; los finales no
 * admiten cambios.
 */
export function accionesEstudio(estado: EstadoEstudio | null): EstadoEstudio[] {
  if (estado === 'pendiente') return ['en_revision'];
  if (estado === 'en_revision') return ['aceptado', 'rechazado'];
  return [];
}

export function etiquetaAccionEstudio(estado: EstadoEstudio): string {
  switch (estado) {
    case 'en_revision':
      return 'Iniciar revisión';
    case 'aceptado':
      return 'Aprobar';
    case 'rechazado':
      return 'Rechazar';
    default:
      return 'Actualizar';
  }
}

/** Texto de la confirmacion previa a mover el estado. */
export function confirmacionAccionEstudio(estado: EstadoEstudio): string {
  switch (estado) {
    case 'en_revision':
      return 'El estudio pasa a revisión. Después vas a poder aprobarlo o rechazarlo.';
    case 'aceptado':
      return 'Al aprobar el estudio, sus condiciones quedan registradas en el paciente.';
    case 'rechazado':
      return 'El estudio queda rechazado y no materializa ninguna condición.';
    default:
      return '';
  }
}

/**
 * URL de la vista previa de un adjunto. Es una ruta interna de la SPA: al
 * abrirla en otra pestaña, la página pide el archivo con el token del usuario
 * en vez de exponer un enlace público al archivo privado.
 */
export function urlVistaAdjunto(
  idEstudio: string,
  adjunto: Pick<AdjuntoEstudio, 'id' | 'nombreOriginal'>,
): string {
  const nombre = encodeURIComponent(adjunto.nombreOriginal);
  return `/adjuntos/estudios/${idEstudio}/${adjunto.id}?nombre=${nombre}`;
}
