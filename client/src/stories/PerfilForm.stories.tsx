import type { Meta, StoryObj } from '@storybook/react-vite';

import { PerfilForm } from '@/components/cuenta/PerfilForm';
import type { Session } from '@/types/auth';

const personaBase: Session['persona'] = {
  id: 'persona-1',
  nombre: 'Ana',
  apellido: 'Pérez',
  email: 'ana@curita.com',
  numeroDocumento: 30123456,
  telefono: null,
  fechaNacimiento: '1990-05-14',
  sexo: 'Femenino',
  domicilio: 'Av. Siempre Viva 742',
  matriculas: [],
};

const meta = {
  title: 'Cuenta/PerfilForm',
  component: PerfilForm,
  parameters: { layout: 'padded' },
  args: {
    persona: personaBase,
    isSubmitting: false,
    errores: {},
    onSubmit: () => {},
  },
  argTypes: {
    onSubmit: { action: 'submit' },
  },
} satisfies Meta<typeof PerfilForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Datos de identidad en placeholder y campos editables detrás de «Editar». */
export const ConEmail: Story = {};

export const ConEmailYTelefono: Story = {
  args: {
    persona: { ...personaBase, telefono: '299 555 0001' },
  },
};

export const ConObraSocialYMatricula: Story = {
  args: {
    persona: {
      ...personaBase,
      obraSocial: 'OSDE',
      matriculas: [{ subtipo: 'medico', numeroMatricula: 'MAT-1234' }],
    },
  },
};

/** Persona sin email cargado: el placeholder queda vacío. */
export const SinEmail: Story = {
  args: { persona: { ...personaBase, email: null } },
};

/** Errores del server mapeados por campo. */
export const ConErroresDelServer: Story = {
  args: {
    errores: {
      passwordActual: 'La contraseña actual no es correcta.',
      email: 'El email ya está en uso por otra persona.',
    },
  },
};

/** El botón «Guardar» queda deshabilitado mientras se envía. */
export const SubmitEnCurso: Story = {
  args: { isSubmitting: true },
};
