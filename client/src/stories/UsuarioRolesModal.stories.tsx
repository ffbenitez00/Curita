import type { Meta, StoryObj } from '@storybook/react-vite';

import { UsuarioRolesModal } from '@/components/usuarios/UsuarioRolesModal';
import type { UsuarioDetalle } from '@/types/usuario';

const meta = {
  title: 'Usuarios/UsuarioRolesModal',
  component: UsuarioRolesModal,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    usuario: null,
    onQuitarRol: () => {},
    onAgregarRol: () => {},
  },
} satisfies Meta<typeof UsuarioRolesModal>;

export default meta;
type Story = StoryObj<typeof UsuarioRolesModal>;

const USUARIO: UsuarioDetalle = {
  id: 'u1',
  personaId: 'p1',
  nombre: 'Lucia',
  apellido: 'Fernandez',
  email: 'lucia.fernandez@curita.com',
  fechaBaja: null,
  roles: [
    { idRol: 'r1', rolNombre: 'MEDICO', idHospital: 'h1' },
    { idRol: 'r2', rolNombre: 'AUDITOR', idHospital: 'h1' },
  ],
};

const SIN_ROLES: UsuarioDetalle = { ...USUARIO, roles: [] };

const TODOS_LOS_ROLES: UsuarioDetalle = {
  ...USUARIO,
  roles: [
    { idRol: 'r1', rolNombre: 'HOSPITAL_ADMIN', idHospital: 'h1' },
    { idRol: 'r2', rolNombre: 'MEDICO', idHospital: 'h1' },
    { idRol: 'r3', rolNombre: 'ENFERMERO', idHospital: 'h1' },
    { idRol: 'r4', rolNombre: 'FARMACEUTA', idHospital: 'h1' },
    { idRol: 'r5', rolNombre: 'RECEPCIONISTA', idHospital: 'h1' },
    { idRol: 'r6', rolNombre: 'AUDITOR', idHospital: 'h1' },
  ],
};

export const SinUsuario: Story = {
  name: 'Sin usuario (no monta)',
  args: {
    usuario: null,
  },
};

export const ConRoles: Story = {
  name: 'Con roles asignados',
  args: {
    usuario: USUARIO,
  },
};

export const SinRoles: Story = {
  name: 'Sin roles asignados',
  args: {
    usuario: SIN_ROLES,
  },
};

export const TodosLosRoles: Story = {
  name: 'Con todos los roles asignados',
  args: {
    usuario: TODOS_LOS_ROLES,
  },
};

export const Cargando: Story = {
  name: 'Cargando ficha',
  args: {
    usuario: null,
    isLoading: true,
  },
};

export const QuitandoRol: Story = {
  name: 'Quitando un rol',
  args: {
    usuario: USUARIO,
    quittingRol: 'MEDICO',
  },
};

export const AgregandoRol: Story = {
  name: 'Agregando un rol',
  args: {
    usuario: USUARIO,
    isAdding: true,
  },
};

export const ErrorAlAgregar: Story = {
  name: 'Error al agregar rol',
  args: {
    usuario: USUARIO,
    errores: {
      numeroMatricula: 'La matricula ya esta registrada.',
    },
  },
};
