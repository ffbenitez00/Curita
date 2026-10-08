import type { Meta, StoryObj } from '@storybook/react-vite';

import { FarmacoFichaModal } from '@/components/farmacia/FarmacoFichaModal';
import { DETALLE_MOCK } from '@/stories/fixtures/farmacia';

const meta = {
  title: 'Farmacia/FarmacoFichaModal',
  component: FarmacoFichaModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    detalle: DETALLE_MOCK,
    isLoading: false,
  },
} satisfies Meta<typeof FarmacoFichaModal>;

export default meta;
type Story = StoryObj<typeof FarmacoFichaModal>;

/** Ficha completa con composición y contraindicaciones. */
export const Default: Story = {};

/** `GET /farmacos/:id` todavía en vuelo. */
export const Cargando: Story = {
  args: { detalle: null, isLoading: true },
};

/** Fármaco sin composición ni contraindicaciones. */
export const Minimo: Story = {
  args: {
    detalle: {
      ...DETALLE_MOCK,
      descripcion: null,
      presentacion: null,
      cantidad: null,
      unidad: null,
      laboratorio: null,
      principiosActivos: [],
      excipientes: [],
      contraindicadoEn: [],
      contraindicadoCon: [],
    },
  },
};
