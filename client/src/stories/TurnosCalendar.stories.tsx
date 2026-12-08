import type { Meta, StoryObj } from '@storybook/react-vite';

import { TurnosCalendar } from '@/components/turnos/TurnosCalendar';
import {
  DIAS_MOCK,
  NOMBRES_ESPECIALIDADES_MOCK,
  NOMBRES_MEDICOS_MOCK,
  NUMEROS_CONSULTORIOS_MOCK,
  TURNOS_MOCK,
} from '@/stories/fixtures/turnos';

const meta = {
  title: 'Turnos/TurnosCalendar',
  component: TurnosCalendar,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    dias: DIAS_MOCK,
    turnos: TURNOS_MOCK,
    nombresMedicos: NOMBRES_MEDICOS_MOCK,
    nombresEspecialidades: NOMBRES_ESPECIALIDADES_MOCK,
    numerosConsultorios: NUMEROS_CONSULTORIOS_MOCK,
    seleccionados: new Set<string>(),
    onToggle: () => {},
    onToggleDia: () => {},
    onEditarConsultorio: () => {},
    isLoading: false,
    isError: false,
  },
} satisfies Meta<typeof TurnosCalendar>;

export default meta;
type Story = StoryObj<typeof TurnosCalendar>;

/** Rango con turnos en distintos estados. */
export const Default: Story = {};

/** Con turnos seleccionados para la baja multiple. */
export const ConSeleccion: Story = {
  args: {
    seleccionados: new Set(['tu-1', 'tu-2']),
  },
};

/** Con la acción de brindar un turno libre a un paciente por DNI. */
export const ConAsignacion: Story = {
  args: {
    puedeAsignar: true,
    onAsignarPaciente: () => {},
    puedeEditarConsultorio: false,
  },
};

/** Espera de `GET /turnos`. */
export const Cargando: Story = {
  args: { isLoading: true, turnos: [] },
};

/** Fallo de `GET /turnos`: la grilla muestra el reintento. */
export const Error: Story = {
  args: { isError: true, turnos: [], onRetry: () => {} },
};

/** Rango sin turnos cargados. */
export const Vacio: Story = {
  args: { turnos: [] },
};
