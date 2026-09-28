import type { Meta, StoryObj } from '@storybook/react-vite';

import { AsyncState } from '@/components/dashboard/AsyncState';

const meta = {
  title: 'Dashboard/AsyncState',
  component: AsyncState,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
} satisfies Meta<typeof AsyncState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Cargando: Story = {
  args: { isLoading: true, isError: false, children: null },
};

export const Error: Story = {
  args: {
    isLoading: false,
    isError: true,
    onRetry: () => {},
    children: null,
  },
};

export const Vacio: Story = {
  args: { isLoading: false, isError: false, isEmpty: true, children: null },
};

export const Exito: Story = {
  args: {
    isLoading: false,
    isError: false,
    children: <p>Contenido cargado.</p>,
  },
};
