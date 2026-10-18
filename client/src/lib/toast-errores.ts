import type { Toast } from '@/context/ToastContext';
import {
  esRolNoSeleccionado,
  mensajeDeError,
  rolesSugeridosDe,
} from '@/lib/api-errors';

/**
 * Toast de error de una mutación. Un 403 `ROL_NO_SELECCIONADO` merece su propio
 * toast: avisa que el rol de la vista activa no habilita la operación y deja
 * cambiar de vista con las CTAs que renderiza el contenedor (idVistas de los
 * roles que sí la cubren, mapeadas a su etiqueta con la sesión).
 */
export function toastDeError(fallo: string, error: unknown): Omit<Toast, 'id'> {
  if (esRolNoSeleccionado(error)) {
    const sugeridos = rolesSugeridosDe(error);
    return {
      type: 'warning',
      title: 'Rol no seleccionado',
      description:
        mensajeDeError(error) ??
        'Tu rol actual no habilita esta operación. Cambiá de vista para continuar.',
      rolesSugeridos: sugeridos.length > 0 ? sugeridos : undefined,
    };
  }
  return { type: 'error', title: fallo, description: mensajeDeError(error) };
}
