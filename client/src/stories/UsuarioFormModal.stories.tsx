import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { UsuarioFormModal } from '@/components/usuarios/UsuarioFormModal';
import type { UsuarioDetalle } from '@/types/usuario';

const meta = {
  title: 'Usuarios/UsuarioFormModal',
  component: UsuarioFormModal,
  parameters: {
    layout: 'fullscreen',
  },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    modo: 'alta',
    onSubmit: () => {},
  },
} satisfies Meta<typeof UsuarioFormModal>;

export default meta;
type Story = StoryObj<typeof UsuarioFormModal>;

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

export const FormularioVacio: Story = {
  name: 'Formulario vacio (alta)',
  args: {
    modo: 'alta',
  },
};

export const Edicion: Story = {
  name: 'Edicion con datos precargados',
  args: {
    modo: 'edicion',
    usuario: USUARIO,
  },
};

export const ErroresDelServidor: Story = {
  name: 'Errores del servidor por campo',
  args: {
    modo: 'alta',
    errores: {
      email: 'El email ya está registrado.',
      numeroDocumento: 'El documento ya está registrado.',
    },
  },
};

export const Enviando: Story = {
  name: 'Enviando',
  args: {
    modo: 'alta',
    isSubmitting: true,
  },
};

function ValidacionLocal() {
  const [payload, setPayload] = useState<string>('—');

  return (
    <div className="p-6">
      <p className="mb-4 text-sm text-primary-dark/70">
        Enviado: <strong>{payload}</strong>
      </p>
      <UsuarioFormModal
        isOpen
        onOpenChange={() => {}}
        modo="alta"
        onSubmit={(valor) => setPayload(valor.modo)}
      />
    </div>
  );
}

export const Validacion: Story = {
  name: 'Validacion al enviar',
  render: () => <ValidacionLocal />,
};
