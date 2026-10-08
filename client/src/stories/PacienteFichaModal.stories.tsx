import type { Meta, StoryObj } from '@storybook/react-vite';

import { PacienteFichaModal } from '@/components/pacientes/PacienteFichaModal';
import { PACIENTES_MOCK } from '@/stories/fixtures/pacientes';

const meta = {
  title: 'Pacientes/PacienteFichaModal',
  component: PacienteFichaModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    paciente: PACIENTES_MOCK[0],
  },
} satisfies Meta<typeof PacienteFichaModal>;

export default meta;
type Story = StoryObj<typeof PacienteFichaModal>;

/** Ficha del paciente con todos sus datos. */
export const Default: Story = {};

/** Paciente con varios campos sin cargar. */
export const SinDatos: Story = {
  args: { paciente: PACIENTES_MOCK[2] },
};

/** Modal cerrado: no renderiza contenido. */
export const Cerrado: Story = {
  args: { isOpen: false },
};
