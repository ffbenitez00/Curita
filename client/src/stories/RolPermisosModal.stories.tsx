import type { Meta, StoryObj } from '@storybook/react-vite';

import { RolPermisosModal } from '@/components/roles/RolPermisosModal';
import { PERMISOS_MOCK, ROLES_MOCK } from '@/stories/fixtures/roles';

const meta = {
  title: 'Roles/RolPermisosModal',
  component: RolPermisosModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    rol: ROLES_MOCK[1],
    permisos: PERMISOS_MOCK,
    puedeEditar: true,
    onGuardar: () => {},
  },
} satisfies Meta<typeof RolPermisosModal>;

export default meta;
type Story = StoryObj<typeof RolPermisosModal>;

/**
 * Matriz de `HOSPITAL_ADMIN` agrupada por modulo. Sin cambios todavia, asi que
 * el boton de guardar no aparece.
 */
export const Default: Story = {};

/**
 * Vista del `HOSPITAL_ADMIN`: los permisos no se pueden tocar y el boton de
 * guardar no se renderiza. Es el mismo componente en solo lectura, no otra
 * pantalla.
 */
export const SoloLectura: Story = {
  args: { puedeEditar: false },
};

/** Guardando: el modal bloquea y el boton muestra el spinner. */
export const Guardando: Story = {
  args: { isSaving: true },
};

/** El server rechazo la escritura: el error va adentro del modal. */
export const Error: Story = {
  args: {
    isError: true,
    errorMessage: 'Alguno de los permisos no existe o está dado de baja.',
  },
};

/** Catalogo sin sembrar: no hay nada que asignar. */
export const SinPermisos: Story = {
  args: { permisos: [] },
};

/** Sin rol abierto: el componente no renderiza nada. */
export const Cerrado: Story = {
  args: { isOpen: false },
};
