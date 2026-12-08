import { useAuth } from '@/context/AuthContext';

/**
 * Roles disponibles de la cuenta (todos los activos), no el rol seleccionado.
 * Es solo para mostrar u ocultar opciones: la autorización real se resuelve
 * siempre en el servidor desde `usuario_rol`.
 */
export function useTieneRolAsignado(nombre: string): boolean {
  const { session } = useAuth();
  return Boolean(session?.roles.some((rol) => rol.nombre === nombre));
}
