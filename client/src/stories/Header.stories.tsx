import type { Meta, StoryObj } from '@storybook/react-vite';

import { authOnly, conSesion, sinSesion, withAuth } from '@/stories/decorators';

import { Header } from '@/components/layout/Header';

const meta = {
  title: 'Layout/Header',
  component: Header,
  parameters: { layout: 'fullscreen' },
  decorators: [withAuth(sinSesion)],
  tags: ['autodocs'],
} satisfies Meta<typeof Header>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {};

export const ConSesion: Story = {
  name: 'Con sesión',
  decorators: [authOnly(conSesion)],
};
