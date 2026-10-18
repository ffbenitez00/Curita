import type { Meta, StoryObj } from '@storybook/react-vite';

import { PermisosTable } from '@/components/roles/PermisosTable';
import { PERMISOS_MOCK, ROLES_MOCK } from '@/stories/fixtures/roles';

const meta = {
  title: 'Roles/PermisosTable',
  component: PermisosTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    permisos: PERMISOS_MOCK,
    roles: ROLES_MOCK,
    isLoading: false,
    isError: false,
  },
} satisfies Meta<typeof PermisosTable>;

export default meta;
type Story = StoryObj<typeof PermisosTable>;

/** Catalogo de solo lectura, con los roles que tienen cada permiso. */
export const Default: Story = {};

/**
 * Permiso sin asignar: se distingue de los que tienen un rol para que quede
 * claro que existe pero todavia no aplica a nadie.
 */
export const ConPermisoSinAsignar: Story = {
  args: {
    roles: ROLES_MOCK.map((rol) => ({
      ...rol,
      permisos: rol.permisos.filter(
        (nombre) =>
          nombre !== 'hospitales.ver' && nombre !== 'roles.gestionar_permisos',
      ),
    })),
  },
};

/** Espera de la consulta del catalogo. */
export const Cargando: Story = {
  args: { isLoading: true, permisos: [], roles: [] },
};

/** Fallo de `GET /permisos`. */
export const Error: Story = {
  args: { isError: true, permisos: [], roles: [], onRetry: () => {} },
};

/** Catalogo vacio: la pantalla sugiere correr el seed. */
export const Vacio: Story = {
  args: { permisos: [], roles: [] },
};
