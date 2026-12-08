import type { Meta, StoryObj } from '@storybook/react-vite';

import { TurnoConsultorioModal } from '@/components/turnos/TurnoConsultorioModal';
import { CONSULTORIOS_MOCK, TURNOS_MOCK } from '@/stories/fixtures/turnos';

const meta = {
  title: 'Turnos/TurnoConsultorioModal',
  component: TurnoConsultorioModal,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    turno: TURNOS_MOCK[0],
    consultorios: CONSULTORIOS_MOCK,
    onSubmit: () => {},
  },
} satisfies Meta<typeof TurnoConsultorioModal>;

export default meta;
type Story = StoryObj<typeof TurnoConsultorioModal>;

/** Turno ya asignado a un consultorio. */
export const Default: Story = {};

/** Turno sin consultorio. */
export const SinConsultorio: Story = {
  args: { turno: TURNOS_MOCK[2] },
};

/** Error del servidor al reasignar. */
export const Error: Story = {
  args: { errorMessage: 'El consultorio ya está ocupado en ese horario.' },
};
