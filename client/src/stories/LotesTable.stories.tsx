import type { Meta, StoryObj } from '@storybook/react-vite';

import { LotesTable } from '@/components/farmacia/LotesTable';
import { LOTES_MOCK } from '@/stories/fixtures/farmacia';

const NOMBRES = new Map([
  ['fa-1', 'Amoxicilina 500 mg'],
  ['fa-2', 'Ibuprofeno 400 mg'],
  ['fa-3', 'Paracetamol 500 mg'],
]);

const meta = {
  title: 'Farmacia/LotesTable',
  component: LotesTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    lotes: LOTES_MOCK,
    nombresFarmacos: NOMBRES,
    isLoading: false,
    isError: false,
    puedeDespachar: true,
    puedeDarDeBaja: true,
    onDespachar: () => {},
    onDarDeBaja: () => {},
    onDescartar: () => {},
  },
} satisfies Meta<typeof LotesTable>;

export default meta;
type Story = StoryObj<typeof LotesTable>;

/** Stock con lotes en distintos estados. */
export const Default: Story = {};

/** Sin nombres conocidos para los fármacos: cae al id truncado. */
export const SinNombres: Story = {
  args: { nombresFarmacos: new Map() },
};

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
  args: { puedeDespachar: false, puedeDarDeBaja: false },
};
