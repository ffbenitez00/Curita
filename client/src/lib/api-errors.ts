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

/** Mensaje de error para un Toast: el detalle del server si lo hay. */
export function mensajeDeError(error: unknown): string | undefined {
  if (error instanceof ApiError) {
    return error.details[0]?.message ?? error.message;
  }
  return undefined;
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
