import type { Meta, StoryObj } from '@storybook/react-vite';

import { PacientesTable } from '@/components/pacientes/PacientesTable';
import { PACIENTES_MOCK } from '@/stories/fixtures/pacientes';

const meta = {
  title: 'Pacientes/PacientesTable',
  component: PacientesTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    pacientes: PACIENTES_MOCK,
    isLoading: false,
    isError: false,
    onVerFicha: () => {},
  },
} satisfies Meta<typeof PacientesTable>;

export default meta;
type Story = StoryObj<typeof PacientesTable>;

/** Listado con pacientes de todos los hospitales. */
export const Default: Story = {};

/** Menú de fila con las acciones habilitadas por permisos. */
export const ConAcciones: Story = {
  args: {
    onEditar: () => {},
    onVerTurnos: () => {},
    onVerEstudios: () => {},
    onVerHistorial: () => {},
  },
};

/** Espera de `GET /pacientes`. */
export const Cargando: Story = {
  args: { isLoading: true, pacientes: [] },
};

/** Fallo de `GET /pacientes`: la tabla muestra el reintento. */
export const Error: Story = {
  args: { isError: true, pacientes: [], onRetry: () => {} },
};

/** Sin resultados para la búsqueda. */
export const Vacio: Story = {
  args: { pacientes: [] },
};
