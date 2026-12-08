import type { Meta, StoryObj } from '@storybook/react-vite';

import { BajaConfirmModal } from '@/components/usuarios/BajaConfirmModal';
import type { Usuario } from '@/types/usuario';

const meta = {
  title: 'Usuarios/BajaConfirmModal',
  component: BajaConfirmModal,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    usuario: null,
    modo: 'baja',
    onConfirm: () => {},
  },
} satisfies Meta<typeof BajaConfirmModal>;

export default meta;
type Story = StoryObj<typeof BajaConfirmModal>;

const USUARIO: Usuario = {
  id: 'u1',
  personaId: 'p1',
  nombre: 'Lucia',
  apellido: 'Fernandez',
  email: 'lucia.fernandez@curita.com',
  fechaBaja: null,
  roles: ['MEDICO', 'AUDITOR'],
  asignaciones: [],
  hospitales: [],
};

const SIN_EMAIL: Usuario = { ...USUARIO, email: null };

export const SinUsuario: Story = {
  name: 'Sin usuario (no monta)',
  args: {
    usuario: null,
  },
};

export const Baja: Story = {
  name: 'Baja',
  args: {
    usuario: USUARIO,
    modo: 'baja',
  },
};

export const Reactivar: Story = {
  name: 'Reactivar',
  args: {
    usuario: { ...USUARIO, fechaBaja: '2026-01-15T10:00:00.000Z' },
    modo: 'reactivar',
  },
};

export const SinEmail: Story = {
  name: 'Usuario sin email',
  args: {
    usuario: SIN_EMAIL,
    modo: 'baja',
  },
};

export const Confirmando: Story = {
  name: 'Confirmando',
  args: {
    usuario: USUARIO,
    modo: 'baja',
    isSubmitting: true,
  },
};

export const Error: Story = {
  name: 'Error',
  args: {
    usuario: USUARIO,
    modo: 'baja',
    errorMessage: 'No se pudo dar de baja al usuario.',
  },
};
