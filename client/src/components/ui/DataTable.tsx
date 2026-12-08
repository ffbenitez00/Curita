import { AsyncState } from '@/components/dashboard/AsyncState';
import { TableScrollHint } from '@/components/ui/TableScrollHint';
import {
  ordenarFilas,
  siguienteDescriptor,
  type SortDescriptor,
  type ValorOrden,
} from '@/lib/tabla';
import { Table } from '@heroui/react';
import { useState, type ReactNode } from 'react';

export type DataTableColumn<T> = {
  key: string;
  header: string;
  render: (item: T, index: number) => ReactNode;
  className?: string;
  /**
   * Valor que usa el ordenamiento cliente. Sin `sortValue` la columna no es
   * ordenable (la columna de acciones nunca lo declara).
   */
  sortValue?: (item: T) => ValorOrden;
};

type SortingMode = 'client' | 'server';

type Props<T> = {
  columns: DataTableColumn<T>[];
  items: T[];
  isLoading: boolean;
  isError: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  errorMessage?: string;
  onRetry?: () => void;
  rowKey: (item: T) => string;
  actions?: {
    render: (item: T) => ReactNode;
    header?: string;
  };
  /**
   * `client` ordena en memoria con `sortValue`; `server` solo refleja el
   * descriptor y delega el orden al backend. Default: `client`.
   */
  sorting?: SortingMode;
  /** Descriptor controlado. `null` = orden original. */
  sortDescriptor?: SortDescriptor | null;
  /** Notifica el ciclo ascendente ↔ descendente. */
  onSortChange?: (descriptor: SortDescriptor | null) => void;
  /** Nombre accesible: RAC exige aria-label en la tabla. */
  ariaLabel?: string;
  className?: string;
};

export function DataTable<T>({
  columns,
  items,
  isLoading,
  isError,
  isEmpty = false,
  emptyMessage = 'No hay información para mostrar.',
  errorMessage = 'No se pudo cargar la lista.',
  onRetry,
  rowKey,
  actions,
  sorting = 'client',
  sortDescriptor,
  onSortChange,
  ariaLabel = 'Tabla',
  className,
}: Props<T>) {
  const [descriptorInterno, setDescriptorInterno] =
    useState<SortDescriptor | null>(null);

  const esControlado = sortDescriptor !== undefined;
  const descriptor = esControlado
    ? (sortDescriptor ?? null)
    : descriptorInterno;

  // La columna de acciones va primero y no participa del ordenamiento.
  const allColumns: DataTableColumn<T>[] = actions
    ? [
        {
          key: 'actions',
          header: actions.header ?? 'Acciones',
          render: actions.render as (item: T, index: number) => ReactNode,
        },
        ...columns,
      ]
    : columns;

  const indiceCabeceraFila = actions ? 1 : 0;

  // Controlado sin handler = solo lectura: no se puede cambiar el orden.
  const puedeCambiarOrden = esControlado ? Boolean(onSortChange) : true;

  const columnaOrdenada =
    sorting === 'client' && descriptor
      ? allColumns.find((col) => col.key === descriptor.column)
      : undefined;

  const itemsOrdenados =
    columnaOrdenada?.sortValue !== undefined
      ? ordenarFilas(items, descriptor, columnaOrdenada.sortValue, rowKey)
      : items;

  function manejarOrden(siguiente: {
    column: string | number;
    direction: 'ascending' | 'descending';
  }) {
    const nuevo = siguienteDescriptor(descriptor, String(siguiente.column));

    if (!esControlado) {
      setDescriptorInterno(nuevo);
    }
    onSortChange?.(nuevo);
  }

  return (
    <AsyncState
      isLoading={isLoading}
      isError={isError}
      isEmpty={isEmpty && !isLoading && !isError}
      emptyMessage={emptyMessage}
      errorMessage={errorMessage}
      onRetry={onRetry}
    >
      <TableScrollHint>
        <Table className={className}>
          <Table.ScrollContainer>
            <Table.Content
              aria-label={ariaLabel}
              sortDescriptor={descriptor ?? undefined}
              onSortChange={manejarOrden}
              className="min-w-max"
            >
              <Table.Header>
                {allColumns.map((col, index) => {
                  const ordenable =
                    puedeCambiarOrden &&
                    col.key !== 'actions' &&
                    (sorting === 'server' || col.sortValue !== undefined);

                  return (
                    <Table.Column
                      key={col.key}
                      id={col.key}
                      className={col.className}
                      isRowHeader={index === indiceCabeceraFila}
                      allowsSorting={ordenable}
                    >
                      {ordenable
                        ? ({ sortDirection }) => (
                            <Table.SortableColumnHeader
                              sortDirection={sortDirection}
                            >
                              {col.header}
                            </Table.SortableColumnHeader>
                          )
                        : col.header}
                    </Table.Column>
                  );
                })}
              </Table.Header>
              <Table.Body>
                {itemsOrdenados.map((item, index) => (
                  <Table.Row key={rowKey(item)} id={rowKey(item)}>
                    {allColumns.map((col) => (
                      <Table.Cell key={col.key} className={col.className}>
                        {col.render(item, index)}
                      </Table.Cell>
                    ))}
                  </Table.Row>
                ))}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      </TableScrollHint>
    </AsyncState>
  );
}
