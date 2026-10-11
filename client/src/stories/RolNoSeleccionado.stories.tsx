import type { Meta, StoryObj } from '@storybook/react-vite';

import { RolNoSeleccionado } from '@/components/dashboard/RolNoSeleccionado';
import { idVista } from '@/lib/vista-utils';
import { withVistaYSesion } from '@/stories/decorators';

const meta = {
  title: 'Dashboard/RolNoSeleccionado',
  component: RolNoSeleccionado,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
} satisfies Meta<typeof RolNoSeleccionado>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * La vista activa (MEDICO · Hospital Norte) no habilita la sección pero otro
 * rol asignado sí: el banner ofrece el CTA "Cambiar a ..." de esa vista. Es el
 * mismo aviso que un 403 `ROL_NO_SELECCIONADO` de una mutación.
 */
export const ConSugerencia: Story = {
  decorators: [withVistaYSesion()],
  args: {
    rolesSugeridos: [idVista('rol-admin', 'global')],
  },
};

/** Varios roles asignados cubren la operación: un CTA por cada vista. */
export const VariasSugerencias: Story = {
  decorators: [withVistaYSesion()],
  args: {
    rolesSugeridos: [
      idVista('rol-admin', 'global'),
      idVista('rol-medico', 'hospital-norte'),
    ],
  },
};

/** Sin sugerencias resolubles (puede pasar si la vista ya no existe). */
export const SinSugerencias: Story = {
  decorators: [withVistaYSesion()],
  args: {
    rolesSugeridos: ['rol-inexistente:global'],
  },
};
