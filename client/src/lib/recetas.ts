import { formatearFechaHora } from '@/lib/formatos';
import type { CambioEstadoReceta } from '@/types/receta';

/** Responsable legible de un cambio de estado (apellido y nombre). */
export function responsableCambioReceta(cambio: CambioEstadoReceta): string {
  return [cambio.usuarioApellido, cambio.usuarioNombre]
    .filter(Boolean)
    .join(' ');
}

/** Resumen de un cambio para las tablas: fecha y responsable. */
export function textoCambioReceta(cambio: CambioEstadoReceta | null): string {
  if (!cambio) return 'Sin cambios registrados';
  const fecha = formatearFechaHora(cambio.fecha);
  const responsable = responsableCambioReceta(cambio);
  return responsable ? `${fecha} · ${responsable}` : fecha;
}

/** Origen desde el que se abrió la vista imprimible de una receta. */
export const ORIGENES_RECETA = ['emitidas', 'mis-recetas', 'recetas'] as const;

export type OrigenReceta = (typeof ORIGENES_RECETA)[number];

/**
 * Cada listado tiene su propia ruta y su propia guarda. Los roles son los
 * mismos que declara la navegación y `RequirePermiso`, para que "Volver" y el
 * acceso directo por URL no discrepen.
 */
export const VISTAS_POR_ORIGEN_RECETA: Record<
  OrigenReceta,
  { to: string; label: string; nombre: string; roles: string[] }
> = {
  emitidas: {
    to: '/dashboard/recetas/emitidas',
    label: 'Volver a mis emisiones',
    nombre: 'Mis emisiones',
    roles: ['SUPER_ADMIN', 'MEDICO'],
  },
  'mis-recetas': {
    to: '/dashboard/mis-recetas',
    label: 'Volver a mis recetas',
    nombre: 'Mis recetas',
    roles: ['PACIENTE'],
  },
  recetas: {
    to: '/dashboard/recetas',
    label: 'Volver a recetas',
    nombre: 'Recetas',
    roles: ['SUPER_ADMIN', 'FARMACEUTA', 'AUDITOR'],
  },
};

/**
 * El parámetro `origen` lo pone el listado que abrió la receta. Si falta (acceso
 * directo por URL o bookmark), se infiere del rol activo para caer en la vista
 * que ese rol realmente usa.
 */
export function resolverOrigenReceta(
  valor: string | null,
  rolActivo?: string | null,
): OrigenReceta {
  if (valor === 'emitidas' || valor === 'mis-recetas' || valor === 'recetas') {
    return valor;
  }
  if (rolActivo === 'MEDICO') return 'emitidas';
  if (rolActivo === 'PACIENTE') return 'mis-recetas';
  return 'recetas';
}
