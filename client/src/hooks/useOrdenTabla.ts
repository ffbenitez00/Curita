import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { descriptorDesdeParams, type SortDescriptor } from '@/lib/tabla';

type Opciones = {
  /** Claves ordenables aceptadas por la tabla. Debe ser una constante estable. */
  columnas: readonly string[];
  /** Parámetro de URL para la columna (default `orden`). */
  paramOrden?: string;
  /** Parámetro de URL para la dirección (default `direccion`). */
  paramDireccion?: string;
  /** Parámetro de página que se reinicia al cambiar el orden (default `pagina`). */
  paramPagina?: string;
};

/**
 * Orden respaldado por la URL para tablas paginadas por el backend. El estado
 * vive en el query string para que el listado sea compartible y sobreviva a la
 * navegación.
 */
export function useOrdenTabla({
  columnas,
  paramOrden = 'orden',
  paramDireccion = 'direccion',
  paramPagina = 'pagina',
}: Opciones): {
  sortDescriptor: SortDescriptor | null;
  onSortChange: (descriptor: SortDescriptor | null) => void;
} {
  const [searchParams, setSearchParams] = useSearchParams();

  const sortDescriptor = useMemo(
    () =>
      descriptorDesdeParams(searchParams, columnas, {
        orden: paramOrden,
        direccion: paramDireccion,
      }),
    [searchParams, columnas, paramOrden, paramDireccion],
  );

  const onSortChange = useCallback(
    (descriptor: SortDescriptor | null) => {
      const next = new URLSearchParams(searchParams);

      if (descriptor) {
        next.set(paramOrden, descriptor.column);
        next.set(
          paramDireccion,
          descriptor.direction === 'ascending' ? 'asc' : 'desc',
        );
      } else {
        next.delete(paramOrden);
        next.delete(paramDireccion);
      }

      // Un orden nuevo siempre arranca en la primera página.
      next.delete(paramPagina);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams, paramOrden, paramDireccion, paramPagina],
  );

  return { sortDescriptor, onSortChange };
}
