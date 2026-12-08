import type { Meta, StoryObj } from '@storybook/react-vite';

import { HistorialPreview } from '@/components/historial/HistorialPreview';
import { HISTORIAL_CLINICO_MOCK } from '@/stories/fixtures/historial';

const meta = {
  title: 'Historial/HistorialPreview',
  component: HistorialPreview,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    historial: HISTORIAL_CLINICO_MOCK,
    alcance: 'clinico',
    onVolver: () => {},
  },
} satisfies Meta<typeof HistorialPreview>;

export default meta;
type Story = StoryObj<typeof HistorialPreview>;

export const Default: Story = {};
