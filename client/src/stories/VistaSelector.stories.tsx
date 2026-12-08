import type { Meta, StoryObj } from '@storybook/react-vite';

import { VistaSelector } from '@/components/dashboard/VistaSelector';
import {
  vistaContextMock,
  vistaContextUnica,
  withVista,
} from '@/stories/decorators';

const meta = {
  title: 'Dashboard/VistaSelector',
  component: VistaSelector,
  parameters: { layout: 'centered' },
  decorators: [withVista()],
  tags: ['autodocs'],
} satisfies Meta<typeof VistaSelector>;

export default meta;
type Story = StoryObj<typeof VistaSelector>;

/** Una sola asignación: tarjeta informativa, no interactiva. */
export const UnaVista: Story = {
  decorators: [withVista(vistaContextUnica)],
};

/** Varias asignaciones: un único dropdown con todos los pares rol/hospital. */
export const MultiplesVistas: Story = {
  decorators: [withVista(vistaContextMock)],
};

/** Sin contexto previo: el usuario debe elegir antes de operar. */
export const SinSeleccion: Story = {
  decorators: [
    withVista({
      ...vistaContextMock,
      vistaActiva: null,
      requiereSeleccion: true,
    }),
  ],
};

/** Cambio en curso: disparador bloqueado y spinner. */
export const Cambiando: Story = {
  decorators: [
    withVista({
      ...vistaContextMock,
      cambiando: true,
    }),
  ],
};

/** Error al revalidar: se conserva la vista anterior y se muestra el aviso. */
export const ErrorDeCambio: Story = {
  decorators: [
    withVista({
      ...vistaContextMock,
      errorCambio: 'La asignación ya no está disponible.',
    }),
  ],
};

/** Sin asignaciones: tarjeta de advertencia. */
export const SinAsignaciones: Story = {
  decorators: [
    withVista({
      ...vistaContextMock,
      vistas: [],
      vistaActiva: null,
      esVistaStaff: false,
    }),
  ],
};

/** Modo compacto del header. */
export const Compacto: Story = {
  decorators: [withVista(vistaContextMock)],
  args: { compacto: true },
};
