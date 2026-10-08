import type { Meta, StoryObj } from '@storybook/react-vite';

import { RetiroModal } from '@/components/farmacia/RetiroModal';
import { LOTES_MOCK } from '@/stories/fixtures/farmacia';

const meta = {
  title: 'Farmacia/RetiroModal',
  component: RetiroModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    lote: LOTES_MOCK[0],
    isOpen: true,
    onOpenChange: () => {},
    hospitalId: 'ho-1',
    onSubmit: () => {},
  },
} satisfies Meta<typeof RetiroModal>;

export default meta;
type Story = StoryObj<typeof RetiroModal>;

/** Despacho de un lote disponible. */
export const Default: Story = {};

/** Error del server, p. ej. 409 STOCK_INSUFICIENTE. */
export const Error: Story = {
  args: { errorMessage: 'La cantidad solicitada supera el stock disponible.' },
};

/** Enviando: la confirmación muestra el spinner. */
export const Enviando: Story = {
  args: { isSubmitting: true },
};
