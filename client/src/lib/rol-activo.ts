/**
 * Rol activo persistido para el header `X-Rol-Activo`.
 *
 * Lo escribe `VistaProvider` con el mismo id de vista de `curita.vista.activa`
 * (idVista = `${idRol}:${idHospital|global}`) y lo lee `lib/http.ts` para
 * mandarlo en cada request autenticado. El server autoriza únicamente con este
 * rol, así que el valor debe estar sincronizado con la vista activa.
 */
const ROL_ACTIVO_KEY = 'curita.rol.activo';

export function leerRolActivo(): string | null {
  return localStorage.getItem(ROL_ACTIVO_KEY);
}

export function escribirRolActivo(idVista: string): void {
  localStorage.setItem(ROL_ACTIVO_KEY, idVista);
}

export function limpiarRolActivo(): void {
  localStorage.removeItem(ROL_ACTIVO_KEY);
}
