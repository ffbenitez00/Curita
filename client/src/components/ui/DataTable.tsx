import { AsyncState } from '@/components/dashboard/AsyncState';
import { Table } from '@heroui/react';
import type { ReactNode } from 'react';

type Column<T> = {
  key: string;
  header: string;
  render: (item: T, index: number) => ReactNode;
  className?: string;
};

type Props<T> = {
  columns: Column<T>[];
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
  ariaLabel = 'Tabla',
  className,
}: Props<T>) {
  const allColumns = actions
    ? [
        ...columns,
        {
          key: 'actions',
          header: actions.header ?? 'Acciones',
          render: actions.render as (item: T, index: number) => ReactNode,
        },
      ]
    : columns;

  return (
    <AsyncState
      isLoading={isLoading}
      isError={isError}
      isEmpty={isEmpty && !isLoading && !isError}
      emptyMessage={emptyMessage}
      errorMessage={errorMessage}
      onRetry={onRetry}
    >
      <Table className={className}>
        <Table.Content aria-label={ariaLabel}>
          <Table.Header>
            {allColumns.map((col, index) => (
              <Table.Column
                key={col.key}
                className={col.className}
                isRowHeader={index === 0}
              >
                {col.header}
              </Table.Column>
            ))}
          </Table.Header>
          <Table.Body>
            {items.map((item, index) => (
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
      </Table>
    </AsyncState>
  );
}
