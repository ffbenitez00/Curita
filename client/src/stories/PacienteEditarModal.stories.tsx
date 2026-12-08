import type { Meta, StoryObj } from '@storybook/react-vite';

import { PacienteEditarModal } from '@/components/pacientes/PacienteEditarModal';
import { PACIENTES_MOCK } from '@/stories/fixtures/pacientes';

const meta = {
  title: 'Pacientes/PacienteEditarModal',
  component: PacienteEditarModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    paciente: PACIENTES_MOCK[0],
    onSubmit: () => {},
  },
} satisfies Meta<typeof PacienteEditarModal>;

export default meta;
type Story = StoryObj<typeof PacienteEditarModal>;

/** Edición con la ficha precargada. */
export const Default: Story = {};

/** Paciente con varios campos vacíos. */
export const SinDatos: Story = {
  args: { paciente: PACIENTES_MOCK[2] },
};

/** Enviando: el modal bloquea y el botón muestra el spinner. */
export const Enviando: Story = {
  args: { isSubmitting: true },
};

/** El server rechazó la escritura (p. ej. 409 email repetido). */
export const Error: Story = {
  args: { errorMessage: 'El email ya está registrado.' },
};

/** Sin paciente no monta. */
export const SinPaciente: Story = {
  args: { paciente: null },
};
