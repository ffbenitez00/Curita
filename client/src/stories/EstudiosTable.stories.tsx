import type { Meta, StoryObj } from '@storybook/react-vite';

import { EstudiosTable } from '@/components/estudios/EstudiosTable';
import { ESTUDIOS_MOCK } from '@/stories/fixtures/estudios';

const meta = {
  title: 'Estudios/EstudiosTable',
  component: EstudiosTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    estudios: ESTUDIOS_MOCK,
    isLoading: false,
    isError: false,
    onVerificar: () => {},
  },
} satisfies Meta<typeof EstudiosTable>;

export default meta;
type Story = StoryObj<typeof EstudiosTable>;

/** Estudios en todos los estados, con y sin adjunto. */
export const Default: Story = {};

/** Espera de `GET /estudios`. */
export const Cargando: Story = {
  args: { isLoading: true, estudios: [] },
};

/** Fallo de `GET /estudios`: se ofrece reintentar. */
export const Error: Story = {
  args: { isError: true, estudios: [], onRetry: () => {} },
};

/** Sin estudios para el filtro elegido. */
export const Vacio: Story = {
  args: { estudios: [] },
};
