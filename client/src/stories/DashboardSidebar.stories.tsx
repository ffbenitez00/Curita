import type { Meta, StoryObj } from '@storybook/react-vite';

import { withVista } from '@/stories/decorators';

import { Sidebar } from '@/components/dashboard/Sidebar';

const meta = {
  title: 'Dashboard/Sidebar',
  component: Sidebar,
  parameters: { layout: 'fullscreen' },
  decorators: [withVista],
  tags: ['autodocs'],
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {};
