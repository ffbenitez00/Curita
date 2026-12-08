import type { Meta, StoryObj } from '@storybook/react-vite';

import { TurnoComprobante } from '@/components/turnos/TurnoComprobante';
import { PACIENTES_MOCK } from '@/stories/fixtures/pacientes';
import { COMPROBANTE_MOCK } from '@/stories/fixtures/turnos';

const meta = {
  title: 'Turnos/TurnoComprobante',
  component: TurnoComprobante,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: {
    detalle: COMPROBANTE_MOCK,
    paciente: PACIENTES_MOCK[0],
    cargandoPaciente: false,
    hospitalLogoUrl:
      '/logos/11111111111111111111111111111111/hospital-logo.png',
    hospitalNombre: 'Hospital Norte',
    isLoading: false,
    isError: false,
    onVolver: () => {},
  },
} satisfies Meta<typeof TurnoComprobante>;

export default meta;
type Story = StoryObj<typeof TurnoComprobante>;

/** Comprobante listo para imprimir. */
export const Default: Story = {};

/** Espera de `GET /turnos/:id`. */
export const Cargando: Story = {
  args: { detalle: undefined, paciente: undefined, isLoading: true },
};

/** Fallo de `GET /turnos/:id`. */
export const Error: Story = {
  args: {
    detalle: undefined,
    paciente: undefined,
    isError: true,
    onRetry: () => {},
  },
};
