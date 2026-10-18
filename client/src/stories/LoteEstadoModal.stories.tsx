import type { Meta, StoryObj } from '@storybook/react-vite';

import { LoteEstadoModal } from '@/components/farmacia/LoteEstadoModal';
import { LOTES_MOCK } from '@/stories/fixtures/farmacia';

const meta = {
  title: 'Farmacia/LoteEstadoModal',
  component: LoteEstadoModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    lote: LOTES_MOCK[0],
    isOpen: true,
    onOpenChange: () => {},
    titulo: 'Dar de baja lote',
    confirmLabel: 'Confirmar baja',
    opciones: [
      { value: 'vencido', label: 'Vencido' },
      { value: 'defectuoso', label: 'Defectuoso' },
    ],
    onSubmit: () => {},
  },
} satisfies Meta<typeof LoteEstadoModal>;

export default meta;
type Story = StoryObj<typeof LoteEstadoModal>;

/** Baja de un lote disponible con opciones vencido/defectuoso. */
export const Baja: Story = {};

/** Descarte de un lote vencido (destino único: descartado). */
export const Descartar: Story = {
  args: {
    lote: LOTES_MOCK[2],
    titulo: 'Descartar lote',
    confirmLabel: 'Descartar lote',
    opciones: [{ value: 'descartado', label: 'Descartado' }],
  },
};

/** Error del server, p. ej. 409 transición no permitida. */
export const Error: Story = {
  args: { errorMessage: 'No se puede pasar del estado actual a ese estado.' },
};
