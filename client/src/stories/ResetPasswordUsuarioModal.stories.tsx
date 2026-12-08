import type { Meta, StoryObj } from '@storybook/react-vite';

import { ResetPasswordUsuarioModal } from '@/components/usuarios/ResetPasswordUsuarioModal';
import type { Usuario } from '@/types/usuario';

const USUARIO: Usuario = {
  id: 'u1',
  personaId: 'p1',
  nombre: 'Lucía',
  apellido: 'Fernández',
  email: 'lucia.fernandez@curita.com',
  fechaBaja: null,
  roles: ['MEDICO'],
  asignaciones: [],
  hospitales: [],
};

const meta = {
  title: 'Usuarios/ResetPasswordUsuarioModal',
  component: ResetPasswordUsuarioModal,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    usuario: USUARIO,
    onSubmit: () => {},
  },
} satisfies Meta<typeof ResetPasswordUsuarioModal>;

export default meta;
type Story = StoryObj<typeof ResetPasswordUsuarioModal>;

/** Formulario de contraseña temporal. */
export const Default: Story = {};

/** Enviando: el modal bloquea y el botón muestra el spinner. */
export const Enviando: Story = {
  args: { isSubmitting: true },
};

/** Error del server al restablecer. */
export const Error: Story = {
  args: { errorMessage: 'El usuario no existe.' },
};

/** Sin usuario no monta. */
export const SinUsuario: Story = {
  args: { usuario: null },
};
