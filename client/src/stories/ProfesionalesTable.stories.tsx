import type { Meta, StoryObj } from '@storybook/react-vite';

import { ProfesionalesTable } from '@/components/profesionales/ProfesionalesTable';
import {
  ESPECIALIDADES_MOCK,
  PROFESIONALES_MOCK,
} from '@/stories/fixtures/profesionales';

const meta = {
  title: 'Profesionales/ProfesionalesTable',
  component: ProfesionalesTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    profesionales: PROFESIONALES_MOCK,
    especialidades: ESPECIALIDADES_MOCK,
    isLoading: false,
    isError: false,
    puedeGestionar: true,
    onGestionarEspecialidades: () => {},
  },
} satisfies Meta<typeof ProfesionalesTable>;

export default meta;
type Story = StoryObj<typeof ProfesionalesTable>;

/** Nómina con médicos, enfermeros y farmacéutas. */
export const Default: Story = {};

/** Espera de `GET /profesionales`. */
export const Cargando: Story = {
  args: { isLoading: true, profesionales: [] },
};

/** Fallo de `GET /profesionales`: la tabla muestra el reintento. */
export const Error: Story = {
  args: { isError: true, profesionales: [], onRetry: () => {} },
};

/** Sin resultados para el filtro de especialidad. */
export const Vacio: Story = {
  args: { profesionales: [] },
};

/**
 * Modo lectura (permiso `profesionales.ver` pero sin `profesionales.gestionar`):
 * sin acciones por fila.
 */
export const SoloLectura: Story = {
  args: { puedeGestionar: false },
};
