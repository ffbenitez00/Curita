import type { Meta, StoryObj } from '@storybook/react-vite';

import { HistorialVisitasModal } from '@/components/recepcion/HistorialVisitasModal';
import { VISITAS_MOCK } from '@/stories/fixtures/turnos';

const meta = {
  title: 'Recepcion/HistorialVisitasModal',
  component: HistorialVisitasModal,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    pacienteNombre: 'Pérez, Marta',
    visitas: VISITAS_MOCK,
    isLoading: false,
    isError: false,
  },
} satisfies Meta<typeof HistorialVisitasModal>;

export default meta;
type Story = StoryObj<typeof HistorialVisitasModal>;

/** Historial con visitas registradas. */
export const Default: Story = {};

/** Paciente sin visitas. */
export const Vacio: Story = {
  args: { visitas: [] },
};

/** Espera de `GET /visitas`. */
export const Cargando: Story = {
  args: { visitas: [], isLoading: true },
};

/** Fallo de `GET /visitas`. */
export const Error: Story = {
  args: { visitas: [], isError: true, onRetry: () => {} },
};
