import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Pagination } from '@/components/ui/Pagination';

const meta = {
  title: 'Componentes/Pagination',
  component: Pagination,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof Pagination>;

function PaginationWrapper(props: {
  pagina: number;
  totalPaginas: number;
  onPageChange: (pagina: number) => void;
  isLoading?: boolean;
  showPageNumbers?: boolean;
  maxVisiblePages?: number;
  renderInfo?: (pagina: number, totalPaginas: number) => React.ReactNode;
}) {
  const [pagina, setPagina] = useState(props.pagina);
  return (
    <div style={{ width: '600px' }}>
      <Pagination
        pagina={pagina}
        totalPaginas={props.totalPaginas}
        onPageChange={(p) => {
          setPagina(p);
          props.onPageChange(p);
        }}
        isLoading={props.isLoading}
        showPageNumbers={props.showPageNumbers}
        maxVisiblePages={props.maxVisiblePages}
        renderInfo={props.renderInfo}
      />
      <p className="mt-2 text-center text-sm text-primary-dark/60">
        Página actual: {pagina}
      </p>
    </div>
  );
}

export const Default: Story = {
  name: 'Por defecto',
  render: () => (
    <PaginationWrapper pagina={1} totalPaginas={10} onPageChange={() => {}} />
  ),
};

export const PaginaIntermedia: Story = {
  name: 'Página intermedia',
  render: () => (
    <PaginationWrapper pagina={5} totalPaginas={20} onPageChange={() => {}} />
  ),
};

export const UltimaPagina: Story = {
  name: 'Última página',
  render: () => (
    <PaginationWrapper pagina={10} totalPaginas={10} onPageChange={() => {}} />
  ),
};

export const UnaSolaPagina: Story = {
  name: 'Una sola página (se oculta)',
  render: () => (
    <PaginationWrapper pagina={1} totalPaginas={1} onPageChange={() => {}} />
  ),
};

export const Cargando: Story = {
  name: 'Cargando',
  render: () => (
    <PaginationWrapper
      pagina={3}
      totalPaginas={15}
      onPageChange={() => {}}
      isLoading
    />
  ),
};

export const SinNumeros: Story = {
  name: 'Sin números de página (solo prev/next)',
  render: () => (
    <PaginationWrapper
      pagina={5}
      totalPaginas={50}
      onPageChange={() => {}}
      showPageNumbers={false}
    />
  ),
};

export const MaxVisiblePages: Story = {
  name: 'Máximo 3 páginas visibles',
  render: () => (
    <PaginationWrapper
      pagina={10}
      totalPaginas={100}
      onPageChange={() => {}}
      maxVisiblePages={3}
    />
  ),
};

export const ConInfo: Story = {
  name: 'Con información personalizada',
  render: () => (
    <PaginationWrapper
      pagina={3}
      totalPaginas={10}
      onPageChange={() => {}}
      renderInfo={(pagina, totalPaginas) => (
        <span>
          Página {pagina} de {totalPaginas}
        </span>
      )}
    />
  ),
};
