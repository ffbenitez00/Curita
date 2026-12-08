import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { ActionMenu } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import type { SortDescriptor } from '@/lib/tabla';

type Item = {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  rol: string;
};

const ITEMS: Item[] = [
  {
    id: '1',
    nombre: 'Ana',
    apellido: 'Pérez',
    email: 'ana@example.com',
    rol: 'Médico',
  },
  {
    id: '2',
    nombre: 'Carlos',
    apellido: 'Gómez',
    email: 'carlos@example.com',
    rol: 'Enfermero',
  },
  {
    id: '3',
    nombre: 'María',
    apellido: 'López',
    email: 'maria@example.com',
    rol: 'Farmacéutica',
  },
];

const COLUMNS = [
  {
    key: 'nombre',
    header: 'Nombre',
    render: (item: Item) => item.nombre,
    sortValue: (item: Item) => item.nombre,
  },
  {
    key: 'apellido',
    header: 'Apellido',
    render: (item: Item) => item.apellido,
    sortValue: (item: Item) => item.apellido,
  },
  {
    key: 'email',
    header: 'Email',
    render: (item: Item) => item.email,
    sortValue: (item: Item) => item.email,
  },
  {
    key: 'rol',
    header: 'Rol',
    render: (item: Item) => item.rol,
    sortValue: (item: Item) => item.rol,
  },
];

// Cast DataTable to proper generic type for Storybook
const TypedDataTable = DataTable as unknown as React.ComponentType<{
  columns: {
    key: string;
    header: string;
    render: (item: Item, index: number) => React.ReactNode;
    sortValue?: (item: Item) => string | number | null;
  }[];
  items: Item[];
  rowKey: (item: Item) => string;
  isLoading: boolean;
  isError: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  errorMessage?: string;
  onRetry?: () => void;
  actions?: { header?: string; render: (item: Item) => React.ReactNode };
  sorting?: 'client' | 'server';
  sortDescriptor?: {
    column: string;
    direction: 'ascending' | 'descending';
  } | null;
  onSortChange?: (
    descriptor: {
      column: string;
      direction: 'ascending' | 'descending';
    } | null,
  ) => void;
  className?: string;
}>;

const meta = {
  title: 'Componentes/DataTable',
  component: TypedDataTable,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof TypedDataTable>;

export default meta;
type Story = StoryObj<typeof TypedDataTable>;

type DataTableArgs = {
  columns: {
    key: string;
    header: string;
    render: (item: Item, index: number) => React.ReactNode;
    sortValue?: (item: Item) => string | number | null;
  }[];
  items: Item[];
  rowKey: (item: Item) => string;
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  emptyMessage: string;
  errorMessage: string;
  onRetry: () => void;
  actions?: { header?: string; render: (item: Item) => React.ReactNode };
  sorting?: 'client' | 'server';
};

function createArgs(overrides: Partial<DataTableArgs> = {}): DataTableArgs {
  return {
    columns: COLUMNS,
    items: ITEMS,
    rowKey: (item: Item) => item.id,
    isLoading: false,
    isError: false,
    isEmpty: false,
    emptyMessage: 'No hay información para mostrar.',
    errorMessage: 'No se pudo cargar la lista.',
    onRetry: () => {},
    actions: undefined,
    ...overrides,
  };
}

export const Default: Story = {
  name: 'Por defecto',
  args: createArgs({}),
};

export const Cargando: Story = {
  name: 'Cargando',
  args: createArgs({ isLoading: true }),
};

export const Error: Story = {
  name: 'Error',
  args: createArgs({ isError: true, onRetry: () => alert('retry') }),
};

export const Vacio: Story = {
  name: 'Vacío',
  args: createArgs({ isEmpty: true, items: [] }),
};

export const ConAcciones: Story = {
  name: 'Con acciones de fila',
  args: createArgs({
    actions: {
      header: 'Acciones',
      render: (item: Item) => (
        <ActionMenu
          ariaLabel={`Acciones de ${item.nombre}`}
          items={[
            {
              id: 'editar',
              label: 'Editar',
              onAction: () => alert(`Editar ${item.nombre}`),
            },
            {
              id: 'eliminar',
              label: 'Eliminar',
              variant: 'danger',
              onAction: () => alert(`Eliminar ${item.nombre}`),
            },
          ]}
        />
      ),
    },
  }),
};

export const OrdenCliente: Story = {
  name: 'Orden cliente (asc ↔ desc)',
  args: createArgs({ sorting: 'client' }),
};

export const OrdenServidor: Story = {
  name: 'Orden servidor controlado',
  render: () => {
    const [descriptor, setDescriptor] = useState<SortDescriptor | null>(null);

    return (
      <TypedDataTable
        {...createArgs({ sorting: 'server' })}
        sortDescriptor={descriptor}
        onSortChange={setDescriptor}
      />
    );
  },
};
