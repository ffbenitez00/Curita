import type { Meta, StoryObj } from '@storybook/react-vite';

import { CondicionFormModal } from '@/components/condiciones/CondicionFormModal';
import { CONDICIONES_MOCK } from '@/stories/fixtures/condiciones';

const meta = {
  title: 'Condiciones/CondicionFormModal',
  component: CondicionFormModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    modo: 'alta',
    onSubmit: () => {},
  },
} satisfies Meta<typeof CondicionFormModal>;

export default meta;
type Story = StoryObj<typeof CondicionFormModal>;

/** Alta de una condición nueva. */
export const Alta: Story = {};

/** Edición de una condición existente, con sus valores precargados. */
export const Edicion: Story = {
  args: { modo: 'edicion', condicion: CONDICIONES_MOCK[0] },
};

/** Enviando: el modal bloquea y el botón muestra el spinner. */
export const Enviando: Story = {
  args: { isSubmitting: true },
};

/** El server rechazó la escritura (p. ej. 409 nombre repetido): error visible. */
export const Error: Story = {
  args: { errorMessage: 'Ya existe una condición con ese nombre.' },
};

/** Modal cerrado: no renderiza contenido. */
export const Cerrado: Story = {
  args: { isOpen: false },
};
