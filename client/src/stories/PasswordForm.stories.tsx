import type { Meta, StoryObj } from '@storybook/react-vite';

import { PasswordForm } from '@/components/cuenta/PasswordForm';

const meta = {
  title: 'Cuenta/PasswordForm',
  component: PasswordForm,
  parameters: { layout: 'padded' },
  args: {
    esObligatorio: false,
    isSubmitting: false,
    errores: {},
    onSubmit: () => {},
  },
  argTypes: {
    onSubmit: { action: 'submit' },
  },
} satisfies Meta<typeof PasswordForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Vacio: Story = {};

/** `must_change_password` en true: la pantalla va a Seguridad desde el banner. */
export const Obligatorio: Story = {
  args: { esObligatorio: true },
};

export const ConErroresDelServer: Story = {
  args: {
    errores: {
      passwordActual: 'La contraseña actual no es correcta.',
      passwordNuevo: 'La contraseña debe tener al menos 8 caracteres.',
    },
  },
};

export const CambiandoEnCurso: Story = {
  args: { isSubmitting: true },
};
