import { ApiError } from '@/lib/http';

/**
 * Mapea `ApiError.details` a `{ campo: mensaje }` para los formularios. Cuando
 * el server responde un error sin detalle por campo devuelve un objeto vacio:
 * el mensaje global lo muestra el Toast.
 */
export function erroresPorCampo(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};

  const errores: Record<string, string> = {};
  for (const detail of error.details) {
    if (!errores[detail.field]) {
      errores[detail.field] = detail.message;
    }
  }
  return errores;
}

/** Mensaje de error para UI: prioriza mensajes legibles para el usuario. */
export function mensajeDeError(error: unknown): string | undefined {
  if (error instanceof ApiError) {
    if (error.code === 'ROL_NO_SELECCIONADO') {
      return 'Tu rol actual no habilita esta operación. Cambiá la vista o el contexto.';
    }
    if (
      error.status === 403 ||
      error.code === 'PERMISO_INSUFICIENTE' ||
      error.code === 'FORBIDDEN'
    ) {
      return 'No tenés permisos suficientes para realizar esta operación.';
    }
    return error.message || error.details[0]?.message;
  }
  return undefined;
}

/** Primer `details` con ese `field` (p. ej. `idUsuario`, `idPersona`). */
export function detalleDe(error: unknown, campo: string): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  return error.details.find((detail) => detail.field === campo)?.message;
}

/** 403 del server: la vista activa no cubre la operacion pero otro rol asignado sí. */
export function esRolNoSeleccionado(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'ROL_NO_SELECCIONADO';
}

/** idVistas de los roles que cubren la operacion (`detail.field === 'rolSugerido'`). */
export function rolesSugeridosDe(error: unknown): string[] {
  if (!(error instanceof ApiError)) return [];
  return error.details
    .filter((detail) => detail.field === 'rolSugerido')
    .map((detail) => detail.message);
}
