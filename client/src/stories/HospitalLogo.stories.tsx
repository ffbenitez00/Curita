import type { Meta, StoryObj } from '@storybook/react-vite';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';

const meta = {
  title: 'Hospitales/HospitalLogo',
  component: HospitalLogo,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  args: {
    logoUrl: '/logos/11111111111111111111111111111111/hospital-logo.png',
    nombre: 'Hospital Central',
    size: 'md',
    fallback: 'iniciales',
  },
} satisfies Meta<typeof HospitalLogo>;

export default meta;
type Story = StoryObj<typeof HospitalLogo>;

/** Con archivo publicado el `img` muestra el logo. */
export const Default: Story = {};

/** Sin archivo, el `onError` muestra las iniciales del nombre. */
export const FallbackIniciales: Story = {
  args: {
    logoUrl: '/logos/99999999999999999999999999999999/hospital-logo.png',
  },
};

/** `fallback="ocultar"`: sin archivo no se renderiza nada. */
export const FallbackOculto: Story = {
  args: {
    logoUrl: '/logos/99999999999999999999999999999999/hospital-logo.png',
    fallback: 'ocultar',
  },
};
