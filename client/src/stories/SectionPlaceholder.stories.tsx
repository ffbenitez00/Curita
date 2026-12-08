import type { Meta, StoryObj } from '@storybook/react-vite';

import { SectionPlaceholder } from '@/components/dashboard/SectionPlaceholder';

const meta = {
  title: 'Dashboard/SectionPlaceholder',
  component: SectionPlaceholder,
  parameters: { layout: 'centered' },
  args: {
    title: 'Hospitales',
    description: 'Gestión global de hospitales.',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof SectionPlaceholder>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {};
