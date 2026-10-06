import type { Meta, StoryObj } from '@storybook/react-vite';

import { RolesTable } from '@/components/roles/RolesTable';
import { ROLES_MOCK } from '@/stories/fixtures/roles';

const meta = {
  title: 'Roles/RolesTable',
  component: RolesTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    roles: ROLES_MOCK,
    isLoading: false,
    isError: false,
    onGestionarPermisos: () => {},
  },
} satisfies Meta<typeof RolesTable>;

export default meta;
type Story = StoryObj<typeof RolesTable>;

/** Tabla con los roles del sistema y un adelanto de sus permisos. */
export const Default: Story = {};

/** Espera de la consulta de roles. */
export const Cargando: Story = {
  args: { isLoading: true, roles: [] },
};

/** Fallo de `GET /roles`: la tabla muestra el reintento. */
export const Error: Story = {
  args: { isError: true, roles: [], onRetry: () => {} },
};

/** Catalogo de roles vacio, por ejemplo antes de correr el seed. */
export const Vacio: Story = {
  args: { roles: [] },
};
