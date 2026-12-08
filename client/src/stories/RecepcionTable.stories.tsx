import type { Meta, StoryObj } from '@storybook/react-vite';

import { RecepcionTable } from '@/components/recepcion/RecepcionTable';
import { TURNOS_MOCK } from '@/stories/fixtures/turnos';

const AHORA = new Date('2026-10-19T12:00:00.000Z');

const meta = {
  title: 'Recepcion/RecepcionTable',
  component: RecepcionTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    turnos: TURNOS_MOCK,
    isLoading: false,
    isError: false,
    ahora: AHORA,
    puedeRecepcionar: true,
    puedeAsignar: true,
    onRecepcionar: () => {},
    onAsignar: () => {},
    onVerComprobante: () => {},
    onVerHistorial: () => {},
  },
} satisfies Meta<typeof RecepcionTable>;

export default meta;
type Story = StoryObj<typeof RecepcionTable>;

/** Agenda del día con turnos en distintos estados. */
export const Default: Story = {};

/** Sin permisos operativos: solo lectura. */
export const SoloLectura: Story = {
  args: {
    puedeRecepcionar: false,
    puedeAsignar: false,
  },
};

/** Recepción fuera de tolerancia: el botón queda deshabilitado. */
export const FueraDeTolerancia: Story = {
  args: { ahora: new Date('2026-10-19T18:00:00.000Z') },
};

/** Espera de `GET /turnos`. */
export const Cargando: Story = {
  args: { isLoading: true, turnos: [] },
};

/** Fallo de `GET /turnos`: se ofrece reintentar. */
export const Error: Story = {
  args: { isError: true, turnos: [], onRetry: () => {} },
};

/** Día sin turnos para el filtro elegido. */
export const Vacio: Story = {
  args: { turnos: [] },
};
