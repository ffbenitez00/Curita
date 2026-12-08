import type { Meta, StoryObj } from '@storybook/react-vite';

import { SalaEsperaTable } from '@/components/atencion/SalaEsperaTable';
import { TURNOS_MOCK } from '@/stories/fixtures/turnos';

const EN_ESPERA = TURNOS_MOCK.filter((turno) => turno.estado === 'en_espera');
const EN_ATENCION = TURNOS_MOCK.filter((turno) => turno.estado === 'atendido')
  .slice(0, 1)
  .map((turno) => ({ ...turno, estado: 'en_atencion' as const }));
const TURNOS_SALA = [...EN_ATENCION, ...EN_ESPERA];

const meta = {
  title: 'Atencion/SalaEsperaTable',
  component: SalaEsperaTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    turnos: TURNOS_SALA,
    isLoading: false,
    isError: false,
    onIniciar: () => {},
    onContinuar: () => {},
    onCancelar: () => {},
  },
} satisfies Meta<typeof SalaEsperaTable>;

export default meta;
type Story = StoryObj<typeof SalaEsperaTable>;

/** La atención en curso aparece primero y las demás quedan en espera. */
export const Default: Story = {};

/** Mientras se confirma el inicio de un turno. */
export const Iniciando: Story = {
  args: { turnoIniciandoId: TURNOS_SALA.at(-1)?.id ?? null },
};

/** El médico puede cerrar el turno si el paciente no está en la sala. */
export const Cancelable: Story = {
  args: { puedeCancelar: true },
};

/** Espera de `GET /turnos/sala-espera`. */
export const Cargando: Story = {
  args: { isLoading: true, turnos: [] },
};

/** Fallo de la consulta con opción de reintentar. */
export const Error: Story = {
  args: { isError: true, turnos: [], onRetry: () => {} },
};

/** No hay pacientes en la cola del día. */
export const Vacio: Story = {
  args: { turnos: [] },
};
