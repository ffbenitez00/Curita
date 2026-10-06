import type { Meta, StoryObj } from '@storybook/react-vite';

import Roles from '@/pages/dashboard/Roles';
import { conPermisos, sesionAdminHospital } from '@/stories/decorators';

const meta = {
  title: 'Roles/RolesPage',
  component: Roles,
  parameters: { layout: 'fullscreen' },
  // Sin decorator en la meta: los de story se apilan con los de meta y
  // `conPermisos` ya trae su router.
} satisfies Meta<typeof Roles>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Pagina completa con la pestana de Roles. `fetch` esta interceptado con los
 * fixtures, asi que la tabla y el modal se pueden abrir sin la API.
 */
export const Default: Story = {
  decorators: [conPermisos()],
};

/**
 * Misma pantalla para un `HOSPITAL_ADMIN`: la matriz se puede abrir pero queda
 * en solo lectura, sin boton de guardar.
 */
export const SoloLectura: Story = {
  decorators: [conPermisos(sesionAdminHospital)],
};
