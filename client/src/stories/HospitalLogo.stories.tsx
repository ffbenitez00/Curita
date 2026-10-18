import type { Meta, StoryObj } from '@storybook/react-vite';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';

const meta = {
  title: 'Hospitales/HospitalLogo',
  component: HospitalLogo,
  parameters: { layout: 'centered' },
  tags: ['autodocs'],
  args: {
    idHospital: 'ho-1',
    nombre: 'Hospital Central',
    size: 'md',
    fallback: 'iniciales',
  },
} satisfies Meta<typeof HospitalLogo>;

export default meta;
type Story = StoryObj<typeof HospitalLogo>;

/** Con archivo `{idHospital}.png` publicado el `img` muestra el logo. */
export const Default: Story = {};

/** Sin archivo, el `onError` muestra las iniciales del nombre. */
export const FallbackIniciales: Story = {
  args: { idHospital: 'ho-sin-archivo' },
};

/** `fallback="ocultar"`: sin archivo no se renderiza nada. */
export const FallbackOculto: Story = {
  args: { idHospital: 'ho-sin-archivo', fallback: 'ocultar' },
};
