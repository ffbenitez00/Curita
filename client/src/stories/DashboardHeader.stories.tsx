import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';

const meta = {
  title: 'Dashboard/Header',
  component: DashboardHeader,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <MemoryRouter initialEntries={['/dashboard/usuarios']}>
        <Story />
      </MemoryRouter>
    ),
  ],
  args: {
    persona: { nombre: 'Ana', apellido: 'Pérez', email: 'ana@curita.com' },
    rolLabel: 'SUPER_ADMIN',
    onSignOut: () => {},
  },
  tags: ['autodocs'],
} satisfies Meta<typeof DashboardHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {};
