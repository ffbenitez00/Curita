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
    onVerDetalle: () => {},
    onEditar: () => {},
    onGestionarRoles: () => {},
    onBaja: () => {},
    onReactivar: () => {},
    puedeEditar: true,
    puedeGestionarRoles: true,
    puedeCambiarEstado: true,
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
    numeroDocumento: 29111222,
    fechaBaja: null,
    roles: ['MEDICO', 'AUDITOR'],
    asignaciones: [
      {
        id: 'a1',
        idRol: 'r1',
        rolNombre: 'MEDICO',
        idHospital: 'h1',
        hospitalNombre: 'Hospital Norte',
        fechaAlta: '2025-01-10T10:00:00.000Z',
        fechaBaja: null,
      },
      {
        id: 'a2',
        idRol: 'r2',
        rolNombre: 'AUDITOR',
        idHospital: 'h2',
        hospitalNombre: 'Hospital Sur',
        fechaAlta: '2025-02-10T10:00:00.000Z',
        fechaBaja: null,
      },
    ],
    hospitales: [
      { id: 'h1', nombre: 'Hospital Norte' },
      { id: 'h2', nombre: 'Hospital Sur' },
    ],
    tipo: 'medico',
    especialidadIds: ['e1', 'e2'],
  },
  {
    id: 'u2',
    personaId: 'p2',
    nombre: 'Martin',
    apellido: 'Gomez',
    email: 'martin.gomez@curita.com',
    numeroDocumento: 25444555,
    fechaBaja: null,
    roles: ['HOSPITAL_ADMIN'],
    asignaciones: [
      {
        id: 'a3',
        idRol: 'r3',
        rolNombre: 'HOSPITAL_ADMIN',
        idHospital: 'h1',
        hospitalNombre: 'Hospital Norte',
        fechaAlta: '2025-01-10T10:00:00.000Z',
        fechaBaja: null,
      },
    ],
    hospitales: [{ id: 'h1', nombre: 'Hospital Norte' }],
    tipo: null,
    especialidadIds: [],
  },
  {
    id: 'u3',
    personaId: 'p3',
    nombre: 'Sofia',
    apellido: 'Diaz',
    email: 'sofia.diaz@curita.com',
    numeroDocumento: 30111999,
    fechaBaja: '2026-01-15T10:00:00.000Z',
    roles: ['RECEPCIONISTA'],
    asignaciones: [
      {
        id: 'a4',
        idRol: 'r4',
        rolNombre: 'RECEPCIONISTA',
        idHospital: 'h1',
        hospitalNombre: 'Hospital Norte',
        fechaAlta: '2025-01-10T10:00:00.000Z',
        fechaBaja: '2026-01-15T10:00:00.000Z',
      },
    ],
    hospitales: [{ id: 'h1', nombre: 'Hospital Norte' }],
    tipo: null,
    especialidadIds: [],
  },
  {
    id: 'u4',
    personaId: 'p4',
    nombre: 'Juan',
    apellido: 'Perez',
    email: null,
    numeroDocumento: 22000111,
    fechaBaja: null,
    roles: ['SUPER_ADMIN'],
    asignaciones: [
      {
        id: 'a5',
        idRol: 'r5',
        rolNombre: 'SUPER_ADMIN',
        idHospital: null,
        hospitalNombre: null,
        fechaAlta: '2025-01-10T10:00:00.000Z',
        fechaBaja: null,
      },
    ],
    hospitales: [],
    tipo: null,
    especialidadIds: [],
  },
];

export const ConDatos: Story = {
  name: 'Con datos',
  args: {
    usuarios: USUARIOS,
  },
};

export const Vacio: Story = {
  args: {
    usuarios: [],
  },
};

export const Loading: Story = {
  args: {
    usuarios: [],
    isLoading: true,
  },
};

export const Error: Story = {
  args: {
    usuarios: [],
    isError: true,
    onRetry: () => {},
  },
};

export const SoloLectura: Story = {
  name: 'Solo lectura',
  args: {
    usuarios: USUARIOS,
    puedeEditar: false,
    puedeGestionarRoles: false,
    puedeCambiarEstado: false,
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
        onVerDetalle={(usuario) => setUltima(`ficha ${usuario.nombre}`)}
        onEditar={(usuario) => setUltima(`editar ${usuario.nombre}`)}
        onGestionarRoles={(usuario) => setUltima(`roles ${usuario.nombre}`)}
        onResetPassword={(usuario) => setUltima(`password ${usuario.nombre}`)}
        onBaja={(usuario) => setUltima(`baja ${usuario.nombre}`)}
        onReactivar={(usuario) => setUltima(`reactivar ${usuario.nombre}`)}
        puedeEditar
        puedeGestionarRoles
        puedeCambiarEstado
      />
    </div>
  );
}

export const Acciones: Story = {
  render: () => <ConAcciones />,
};
