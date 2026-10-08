import type { Meta, StoryObj } from '@storybook/react-vite';

import { HospitalFormModal } from '@/components/hospitales/HospitalFormModal';
import { HOSPITALES_MOCK } from '@/stories/fixtures/hospitales';

const meta = {
  title: 'Hospitales/HospitalFormModal',
  component: HospitalFormModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    modo: 'alta',
    onSubmit: () => {},
  },
} satisfies Meta<typeof HospitalFormModal>;

export default meta;
type Story = StoryObj<typeof HospitalFormModal>;

/** Alta de un hospital nuevo. */
export const Alta: Story = {};

/** Edición de un hospital existente, con sus valores precargados. */
export const Edicion: Story = {
  args: { modo: 'edicion', hospital: HOSPITALES_MOCK[0] },
};

/**
 * Edición con gestión de logo institucional (permiso `hospitales.configurar`):
 * preview, subir/reemplazar y quitar.
 */
export const EdicionConLogo: Story = {
  args: {
    modo: 'edicion',
    hospital: HOSPITALES_MOCK[0],
    puedeEditarLogo: true,
    onSubirLogo: () => {},
    onQuitarLogo: () => {},
  },
};

/** Enviando: el modal bloquea y el botón muestra el spinner. */
export const Enviando: Story = {
  args: { isSubmitting: true },
};

/** El server rechazó la escritura (p. ej. 409 nombre o CUIT repetidos). */
export const Error: Story = {
  args: { errorMessage: 'Ya existe un hospital con ese nombre o CUIT.' },
};

/** Modal cerrado: no renderiza contenido. */
export const Cerrado: Story = {
  args: { isOpen: false },
};
