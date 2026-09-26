import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';

import { Audiences } from '@/components/landing/Audiences';

const meta = {
  title: 'Landing/Para quién',
  component: Audiences,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
  tags: ['autodocs'],
} satisfies Meta<typeof Audiences>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {};
