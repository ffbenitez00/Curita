import type { Meta, StoryObj } from '@storybook/react-vite';

import { UsuarioRolesModal } from '@/components/usuarios/UsuarioRolesModal';
import type { AsignacionUsuario, UsuarioDetalle } from '@/types/usuario';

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
    puedeGestionar: true,
    onQuitarRol: () => {},
    onAgregarRol: () => {},
  },
} satisfies Meta<typeof UsuarioRolesModal>;

export default meta;
type Story = StoryObj<typeof UsuarioRolesModal>;

const MEDICO: AsignacionUsuario = {
  id: 'a1',
  idUsuario: 'u1',
  idRol: 'r1',
  rolNombre: 'MEDICO',
  idHospital: 'h1',
  hospitalNombre: 'Hospital Norte',
  fechaAlta: '2025-01-10T10:00:00.000Z',
  fechaBaja: null,
  asignadoPor: { id: 'p9', nombre: 'Ana', apellido: 'Pérez' },
  revocadoPor: null,
  estado: 'activa',
};

const AUDITOR: AsignacionUsuario = {
  ...MEDICO,
  id: 'a2',
  idRol: 'r2',
  rolNombre: 'AUDITOR',
};

const REVOCADA: AsignacionUsuario = {
  ...AUDITOR,
  id: 'a3',
  idRol: 'r3',
  rolNombre: 'ENFERMERO',
  fechaBaja: '2026-02-01T10:00:00.000Z',
  revocadoPor: { id: 'p9', nombre: 'Ana', apellido: 'Pérez' },
  estado: 'revocada',
};

const BASE: UsuarioDetalle = {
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
  asignaciones: [MEDICO, AUDITOR, REVOCADA],
  hospitales: [{ id: 'h1', nombre: 'Hospital Norte' }],
};

const SIN_ROLES: UsuarioDetalle = {
  ...BASE,
  roles: [],
  asignaciones: [],
  hospitales: [],
};

const TODOS_LOS_ROLES: UsuarioDetalle = {
  ...BASE,
  roles: [
    'HOSPITAL_ADMIN',
    'MEDICO',
    'ENFERMERO',
    'FARMACEUTA',
    'RECEPCIONISTA',
    'AUDITOR',
  ],
  asignaciones: [
    MEDICO,
    AUDITOR,
    {
      ...MEDICO,
      id: 'a4',
      idRol: 'r4',
      rolNombre: 'HOSPITAL_ADMIN',
    },
    {
      ...MEDICO,
      id: 'a5',
      idRol: 'r5',
      rolNombre: 'ENFERMERO',
    },
    {
      ...MEDICO,
      id: 'a6',
      idRol: 'r6',
      rolNombre: 'FARMACEUTA',
    },
    {
      ...MEDICO,
      id: 'a7',
      idRol: 'r7',
      rolNombre: 'RECEPCIONISTA',
    },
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
    usuario: BASE,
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

export const SoloLectura: Story = {
  name: 'Solo lectura',
  args: {
    usuario: BASE,
    puedeGestionar: false,
  },
};

export const QuitandoRol: Story = {
  name: 'Quitando un rol',
  args: {
    usuario: BASE,
    quittingId: 'a1',
  },
};

export const AgregandoRol: Story = {
  name: 'Agregando un rol',
  args: {
    usuario: BASE,
    isAdding: true,
  },
};

export const ErrorAlAgregar: Story = {
  name: 'Error al agregar rol',
  args: {
    usuario: BASE,
    errorMessage: 'El usuario ya tiene ese rol activo en el hospital.',
    errores: {
      idHospital: 'Seleccioná un hospital.',
    },
  },
};
