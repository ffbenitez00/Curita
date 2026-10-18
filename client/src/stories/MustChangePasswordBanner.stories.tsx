import type { Meta, StoryObj } from '@storybook/react-vite';

import { MustChangePasswordBanner } from '@/components/cuenta/MustChangePasswordBanner';

const meta = {
  title: 'Cuenta/MustChangePasswordBanner',
  component: MustChangePasswordBanner,
  parameters: { layout: 'padded' },
  args: {
    onIrASeguridad: undefined,
  },
  argTypes: {
    onIrASeguridad: { action: 'irASeguridad' },
  },
} satisfies Meta<typeof MustChangePasswordBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

// El aviso nunca se descarta: la unica forma de apagarlo es que el server acepte
// `PATCH /auth/password`. Por eso no hay story ni estado de "cerrado".
export const Visible: Story = {};

export const ConAccion: Story = {
  args: { onIrASeguridad: () => {} },
};
