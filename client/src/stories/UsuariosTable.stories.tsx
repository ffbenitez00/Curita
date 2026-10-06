import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { UsuariosTable } from '@/components/usuarios/UsuariosTable';
import type { Usuario } from '@/types/usuario';

const meta = {
  title: 'Usuarios/UsuariosTable',
  component: UsuariosTable,
  parameters: {
    layout: 'padded',
  },
  tags: ['autodocs'],
  args: {
    usuarios: [],
    isLoading: false,
    isError: false,
    onEditar: () => {},
    onGestionarRoles: () => {},
    onBaja: () => {},
    onReactivar: () => {},
  },
} satisfies Meta<typeof UsuariosTable>;

export default meta;
type Story = StoryObj<typeof UsuariosTable>;

const USUARIOS: Usuario[] = [
  {
    id: 'u1',
    personaId: 'p1',
    nombre: 'Lucia',
    apellido: 'Fernandez',
    email: 'lucia.fernandez@curita.com',
    fechaBaja: null,
    roles: ['MEDICO', 'AUDITOR'],
  },
  {
    id: 'u2',
    personaId: 'p2',
    nombre: 'Martin',
    apellido: 'Gomez',
    email: 'martin.gomez@curita.com',
    fechaBaja: null,
    roles: ['HOSPITAL_ADMIN'],
  },
  {
    id: 'u3',
    personaId: 'p3',
    nombre: 'Sofia',
    apellido: 'Diaz',
    email: 'sofia.diaz@curita.com',
    fechaBaja: '2026-01-15T10:00:00.000Z',
    roles: ['RECEPCIONISTA'],
  },
  {
    id: 'u4',
    personaId: 'p4',
    nombre: 'Juan',
    apellido: 'Perez',
    email: null,
    fechaBaja: null,
    roles: [],
  },
];

export const ConDatos: Story = {
  name: 'Con datos',
  args: {
    usuarios: USUARIOS,
  },
};

export const Vacio: Story = {
  name: 'Vacio',
  args: {
    usuarios: [],
  },
};

export const Loading: Story = {
  name: 'Loading',
  args: {
    usuarios: [],
    isLoading: true,
  },
};

export const Error: Story = {
  name: 'Error',
  args: {
    usuarios: [],
    isError: true,
    onRetry: () => {},
  },
};

function ConAcciones() {
  const [ultima, setUltima] = useState('—');

  return (
    <div className="space-y-4">
      <p className="text-sm text-primary-dark/70">
        Ultima accion: <strong>{ultima}</strong>
      </p>
      <UsuariosTable
        usuarios={USUARIOS}
        isLoading={false}
        isError={false}
        onEditar={(usuario) => setUltima(`editar ${usuario.nombre}`)}
        onGestionarRoles={(usuario) => setUltima(`roles ${usuario.nombre}`)}
        onBaja={(usuario) => setUltima(`baja ${usuario.nombre}`)}
        onReactivar={(usuario) => setUltima(`reactivar ${usuario.nombre}`)}
      />
    </div>
  );
}

export const Acciones: Story = {
  name: 'Acciones',
  render: () => <ConAcciones />,
};
