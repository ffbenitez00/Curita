import type { Meta, StoryObj } from '@storybook/react-vite';

import { withVista } from '@/stories/decorators';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';

const meta = {
  title: 'Dashboard/Header',
  component: DashboardHeader,
  parameters: { layout: 'fullscreen' },
  decorators: [withVista],
  args: {
    persona: { nombre: 'Ana', apellido: 'Pérez', email: 'ana@curita.com' },
    rolLabel: 'MEDICO',
    onSignOut: () => {},
    onMenuOpen: () => {},
  },
  tags: ['autodocs'],
} satisfies Meta<typeof DashboardHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {};
