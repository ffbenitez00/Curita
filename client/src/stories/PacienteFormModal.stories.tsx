import type { Meta, StoryObj } from '@storybook/react-vite';

import { PacienteFormModal } from '@/components/pacientes/PacienteFormModal';

const meta = {
  title: 'Pacientes/PacienteFormModal',
  component: PacienteFormModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    onSubmit: () => {},
  },
} satisfies Meta<typeof PacienteFormModal>;

export default meta;
type Story = StoryObj<typeof PacienteFormModal>;

/** Alta de un paciente nuevo. */
export const Alta: Story = {};

/** Enviando: el modal bloquea y el botón muestra el spinner. */
export const Enviando: Story = {
  args: { isSubmitting: true },
};

/** El server rechazó la escritura (p. ej. 409 documento repetido). */
export const Error: Story = {
  args: { errorMessage: 'El número de documento ya está registrado.' },
};

/** Modal cerrado: no renderiza contenido. */
export const Cerrado: Story = {
  args: { isOpen: false },
};
