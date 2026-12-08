import type { Meta, StoryObj } from '@storybook/react-vite';

import { SeleccionContexto } from '@/components/dashboard/SeleccionContexto';
import { vistaContextMock, withVista } from '@/stories/decorators';

const meta = {
  title: 'Dashboard/SeleccionContexto',
  component: SeleccionContexto,
  parameters: { layout: 'padded' },
  decorators: [withVista()],
  tags: ['autodocs'],
} satisfies Meta<typeof SeleccionContexto>;

export default meta;
type Story = StoryObj<typeof SeleccionContexto>;

const SIN_CONTEXTO = {
  ...vistaContextMock,
  vistaActiva: null,
  requiereSeleccion: true,
};

/** Varias asignaciones sin contexto previo: el usuario debe elegir. */
export const VariasAsignaciones: Story = {
  decorators: [withVista(SIN_CONTEXTO)],
};

/** Mientras se valida la asignación contra el servidor. */
export const Cambiando: Story = {
  decorators: [
    withVista({
      ...SIN_CONTEXTO,
      cambiando: true,
    }),
  ],
};

/** La asignación elegida ya no es válida; se puede reintentar. */
export const Error: Story = {
  decorators: [
    withVista({
      ...SIN_CONTEXTO,
      errorCambio: 'La asignación ya no está disponible.',
    }),
  ],
};
