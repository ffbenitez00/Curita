import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';

import { UsuarioFormModal } from '@/components/usuarios/UsuarioFormModal';
import type { HospitalResumen, UsuarioDetalle } from '@/types/usuario';

const HOSPITALES: HospitalResumen[] = [
  { id: 'h1', nombre: 'Hospital Norte' },
  { id: 'h2', nombre: 'Hospital Sur' },
];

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
    hospitales: HOSPITALES,
    hospitalActivoId: 'h1',
    esSuperAdminGlobal: false,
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
  numeroDocumento: 29111222,
  sexo: 'Femenino',
  fechaNacimiento: '1990-04-20',
  telefono: '11 5555-1234',
  domicilio: 'Av. Siempre Viva 123',
  fechaAlta: '2025-01-10T10:00:00.000Z',
  fechaBaja: null,
  mustChangePassword: false,
  roles: ['MEDICO', 'AUDITOR'],
  asignaciones: [
    {
      id: 'a1',
      idUsuario: 'u1',
      idRol: 'r1',
      rolNombre: 'MEDICO',
      idHospital: 'h1',
      hospitalNombre: 'Hospital Norte',
      fechaAlta: '2025-01-10T10:00:00.000Z',
      fechaBaja: null,
      asignadoPor: null,
      revocadoPor: null,
      estado: 'activa',
    },
  ],
  hospitales: [{ id: 'h1', nombre: 'Hospital Norte' }],
};

export const FormularioVacio: Story = {
  name: 'Formulario vacio (alta como HOSPITAL_ADMIN)',
  args: {
    modo: 'alta',
  },
};

export const AltaGlobal: Story = {
  name: 'Alta como SUPER_ADMIN global',
  args: {
    modo: 'alta',
    hospitalActivoId: null,
    esSuperAdminGlobal: true,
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
        hospitales={HOSPITALES}
        hospitalActivoId="h1"
        esSuperAdminGlobal={false}
        onSubmit={(valor) => setPayload(valor.modo)}
      />
    </div>
  );
}

export const Validacion: Story = {
  name: 'Validacion al enviar',
  render: () => <ValidacionLocal />,
};
