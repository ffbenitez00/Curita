import type { Meta, StoryObj } from '@storybook/react-vite';

import { Logo } from '@/components/Logo';

const meta = {
  title: 'Branding/Logo',
  component: Logo,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
} satisfies Meta<typeof Logo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {
  args: {
    className: 'size-10',
  },
};

/** Tamaño del logo dentro del header del dashboard. */
export const Header: Story = {
  args: {
    className: 'size-8',
  },
};
