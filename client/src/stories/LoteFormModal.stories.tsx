import type { Meta, StoryObj } from '@storybook/react-vite';

import { LoteFormModal } from '@/components/farmacia/LoteFormModal';
import { FARMACOS_MOCK } from '@/stories/fixtures/farmacia';

const meta = {
  title: 'Farmacia/LoteFormModal',
  component: LoteFormModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    hospitalId: 'ho-1',
    farmacos: FARMACOS_MOCK,
    busqueda: '',
    onBusqueda: () => {},
    onSubmit: () => {},
  },
} satisfies Meta<typeof LoteFormModal>;

export default meta;
type Story = StoryObj<typeof LoteFormModal>;

/** Alta de lote (ingreso de stock). */
export const Default: Story = {};

/** Sin resultados en la búsqueda de fármacos. */
export const SinFarmacos: Story = {
  args: { farmacos: [] },
};

/** Error del server, p. ej. 409 stock inconsistente. */
export const Error: Story = {
  args: { errorMessage: 'La cantidad disponible no puede superar la total.' },
};
