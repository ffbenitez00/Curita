import type { Meta, StoryObj } from '@storybook/react-vite';

import { FarmacosTable } from '@/components/farmacia/FarmacosTable';
import { FARMACOS_MOCK } from '@/stories/fixtures/farmacia';

const meta = {
  title: 'Farmacia/FarmacosTable',
  component: FarmacosTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    farmacos: FARMACOS_MOCK,
    isLoading: false,
    isError: false,
    onVerFicha: () => {},
  },
} satisfies Meta<typeof FarmacosTable>;

export default meta;
type Story = StoryObj<typeof FarmacosTable>;

/** Catálogo con resultados de la búsqueda. */
export const Default: Story = {};

/** Vista SUPER_ADMIN global: aparecen editar y dar de baja. */
export const Administrador: Story = {
  args: {
    puedeAdministrar: true,
    onEditar: () => {},
    onDarDeBaja: () => {},
  },
};

/** Espera de `GET /farmacos`. */
export const Cargando: Story = {
  args: { isLoading: true, farmacos: [] },
};

/** Sin resultados para el término buscado. */
export const Vacio: Story = {
  args: { farmacos: [] },
};

/** Fallo de la búsqueda: la tabla muestra el reintento. */
export const Error: Story = {
  args: { isError: true, farmacos: [], onRetry: () => {} },
};
