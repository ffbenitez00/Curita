import type { Meta, StoryObj } from '@storybook/react-vite';

import { SignInForm } from '@/components/auth/SignInForm';

const meta = {
  title: 'Auth/Formulario de inicio de sesión',
  component: SignInForm,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
} satisfies Meta<typeof SignInForm>;

export default meta;
type Story = StoryObj<typeof meta>;

const base = {
  values: { email: '', password: '' },
  errors: {},
  serverError: null,
  isSubmitting: false,
  onChange: () => {},
  onSubmit: () => {},
};

export const Inicial: Story = { args: base };

export const ConErrores: Story = {
  args: {
    ...base,
    values: { email: 'no-es-email', password: '' },
    errors: {
      email: 'Ingresá un correo válido.',
      password: 'Ingresá tu contraseña.',
    },
  },
};

export const CredencialesInvalidas: Story = {
  args: {
    ...base,
    values: { email: 'ana@example.com', password: 'mala' },
    serverError: 'El correo o la contraseña no son correctos.',
  },
};

export const Enviando: Story = {
  args: {
    ...base,
    values: { email: 'ana@example.com', password: 'secreto123' },
    isSubmitting: true,
  },
};
