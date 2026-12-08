import type { Meta, StoryObj } from '@storybook/react-vite';

import { LotesTable } from '@/components/farmacia/LotesTable';
import { LOTES_MOCK } from '@/stories/fixtures/farmacia';

const meta = {
  title: 'Farmacia/LotesTable',
  component: LotesTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    lotes: LOTES_MOCK,
    isLoading: false,
    isError: false,
    puedeDarDeBaja: true,
    onDarDeBaja: () => {},
    onDescartar: () => {},
  },
} satisfies Meta<typeof LotesTable>;

export default meta;
type Story = StoryObj<typeof LotesTable>;

/** Stock con lotes en distintos estados. */
export const Default: Story = {};

/** Espera de `GET /lotes`. */
export const Cargando: Story = {
  args: { isLoading: true, lotes: [] },
};

/** Sin lotes para el hospital elegido. */
export const Vacio: Story = {
  args: { lotes: [] },
};

/** Modo lectura: sin acciones por fila. */
export const SoloLectura: Story = {
  args: { puedeDarDeBaja: false },
};
