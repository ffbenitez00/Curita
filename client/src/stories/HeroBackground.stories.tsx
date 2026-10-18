import type { Meta, StoryObj } from '@storybook/react-vite';

import { HeroBackground } from '@/components/landing/HeroBackground';

const meta = {
  title: 'Landing/HeroBackground',
  component: HeroBackground,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
} satisfies Meta<typeof HeroBackground>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {
  render: () => (
    <div className="relative isolate flex min-h-svh items-center justify-center overflow-hidden bg-pale-grey px-6 text-center">
      <HeroBackground />
      <p className="text-sm font-medium text-primary-dark/60">
        Fondo decorativo del hero (contenido de referencia)
      </p>
    </div>
  ),
};

export const VarianteOscura: Story = {
  render: () => (
    <div className="relative isolate flex min-h-svh items-center justify-center overflow-hidden bg-primary-dark px-6 text-center">
      <HeroBackground variant="dark" />
      <p className="text-sm font-medium text-primary-light/80">
        Fondo decorativo sobre sección oscura (HowItWorks)
      </p>
    </div>
  ),
};
