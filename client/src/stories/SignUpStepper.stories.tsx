import type { Meta, StoryObj } from '@storybook/react-vite';

import { SignUpStepper } from '@/components/auth/SignUpStepper';

const PASOS = ['Datos personales', 'Datos de acceso', 'Confirmación'] as const;

const meta = {
  title: 'Auth/Stepper de registro',
  component: SignUpStepper,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SignUpStepper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Paso1: Story = {
  name: 'Paso 1 · actual',
  args: { steps: PASOS, currentStep: 0 },
};

export const Paso2: Story = {
  name: 'Paso 2 · actual',
  args: { steps: PASOS, currentStep: 1 },
};

export const Paso3: Story = {
  name: 'Paso 3 · actual',
  args: { steps: PASOS, currentStep: 2 },
};
