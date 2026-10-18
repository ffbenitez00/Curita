import type { Meta, StoryObj } from '@storybook/react-vite';

import { PerfilForm } from '@/components/cuenta/PerfilForm';

const meta = {
  title: 'Cuenta/PerfilForm',
  component: PerfilForm,
  parameters: { layout: 'padded' },
  args: {
    emailInicial: 'ana@curita.com',
    telefonoInicial: '',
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

/** Email tomado de la sesion. */
export const ConEmail: Story = {};

export const ConEmailYTelefono: Story = {
  args: { telefonoInicial: '299 555 0001' },
};

/** Persona sin email cargado: el campo arranca vacio. */
export const SinEmail: Story = {
  args: { emailInicial: null },
};

/** Errores del server mapeados por campo. */
export const ConErroresDelServer: Story = {
  args: {
    emailInicial: 'ana@curita.com',
    errores: {
      passwordActual: 'La contraseña actual no es correcta.',
      email: 'El email ya está en uso por otra persona.',
    },
  },
};

/** El error del server se limpia solo al volver a escribir en el campo. */
export const SubmitEnCurso: Story = {
  args: { isSubmitting: true },
};
