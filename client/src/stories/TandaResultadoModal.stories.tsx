import type { Meta, StoryObj } from '@storybook/react-vite';

import { TandaResultadoModal } from '@/components/turnos/TandaResultadoModal';
import { RESULTADO_TANDA_MOCK } from '@/stories/fixtures/turnos';

const meta = {
  title: 'Turnos/TandaResultadoModal',
  component: TandaResultadoModal,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    resultado: RESULTADO_TANDA_MOCK,
  },
} satisfies Meta<typeof TandaResultadoModal>;

export default meta;
type Story = StoryObj<typeof TandaResultadoModal>;

/** Tanda con horarios omitidos por conflicto y por pasado. */
export const ConOmitidos: Story = {};

/** Tanda sin omisiones. */
export const SinOmitidos: Story = {
  args: { resultado: { creados: 8, omitidos: [] } },
};
