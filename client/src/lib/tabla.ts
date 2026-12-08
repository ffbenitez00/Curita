import type { MouseEvent } from 'react';

export type SortDirection = 'ascending' | 'descending';

export type SortDescriptor = {
  column: string;
  direction: SortDirection;
};

/** Dirección que viaja en el query string de la API. */
export type DireccionOrden = 'asc' | 'desc';

export type ValorOrden = string | number | boolean | Date | null | undefined;

function normalizar(valor: ValorOrden): string | number | boolean | null {
  if (valor === null || valor === undefined || valor === '') {
    return null;
  }
  if (valor instanceof Date) {
    return valor.getTime();
  }
  return valor;
}

function compararNoNulos(
  a: string | number | boolean,
  b: string | number | boolean,
): number {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return Number(a) - Number(b);
  }
  // `sensitivity: 'base'` ignora tildes y mayúsculas; la ñ conserva su orden.
  return String(a).localeCompare(String(b), 'es', {
    numeric: true,
    sensitivity: 'base',
  });
}

/**
 * Ordena una copia de `items` por el valor devuelto por `valor`. Los nulos y
 * las cadenas vacías van al final en ambas direcciones y `id` desempata de
 * forma estable.
 */
export function ordenarFilas<T>(
  items: readonly T[],
  descriptor: SortDescriptor | null,
  valor: (item: T) => ValorOrden,
  id: (item: T) => string,
): T[] {
  if (!descriptor) {
    return [...items];
  }

  const descendente = descriptor.direction === 'descending';

  return [...items].sort((a, b) => {
    const va = normalizar(valor(a));
    const vb = normalizar(valor(b));

    if (va === null || vb === null) {
      if (va === null && vb === null) {
        return id(a).localeCompare(id(b));
      }
      return va === null ? 1 : -1;
    }

    const comparacion = compararNoNulos(va, vb);
    if (comparacion !== 0) {
      return descendente ? -comparacion : comparacion;
    }
    return id(a).localeCompare(id(b));
  });
}

/**
 * Ciclo de dos estados: ascendente ↔ descendente.
 * Al cambiar de columna se arranca en ascendente.
 */
export function siguienteDescriptor(
  actual: SortDescriptor | null,
  columna: string,
): SortDescriptor {
  if (!actual || actual.column !== columna) {
    return { column: columna, direction: 'ascending' };
  }
  return {
    column: columna,
    direction: actual.direction === 'ascending' ? 'descending' : 'ascending',
  };
}

/** Traduce el descriptor de la tabla a los parámetros de la API. */
export function aParametrosOrden(descriptor: SortDescriptor | null): {
  orden?: string;
  direccion?: DireccionOrden;
} {
  if (!descriptor) {
    return {};
  }
  return {
    orden: descriptor.column,
    direccion: descriptor.direction === 'ascending' ? 'asc' : 'desc',
  };
}

/**
 * Lee el orden desde la URL. Si la columna no pertenece a la tabla o la
 * dirección no es válida, se ignora y la tabla queda en su orden original.
 */
export function descriptorDesdeParams(
  params: URLSearchParams,
  columnas: readonly string[],
  nombres: { orden?: string; direccion?: string } = {},
): SortDescriptor | null {
  const claveOrden = nombres.orden ?? 'orden';
  const claveDireccion = nombres.direccion ?? 'direccion';
  const columna = params.get(claveOrden);

  if (!columna || !columnas.includes(columna)) {
    return null;
  }

  return {
    column: columna,
    direction:
      params.get(claveDireccion) === 'desc' ? 'descending' : 'ascending',
  };
}

/** Ejecuta una acción al hacer clic en una celda, salvo en controles internos. */
export function manejarClicFila(
  evento: MouseEvent<HTMLElement>,
  accion: () => void,
): void {
  const objetivo = evento.target;
  if (
    objetivo instanceof Element &&
    objetivo.closest(
      'button, a, input, select, textarea, [role="button"], [role="menuitem"], [role="checkbox"], [role="radio"]',
    )
  ) {
    return;
  }
  accion();
}
