import type { Meta, StoryObj } from '@storybook/react-vite';

import { RecetasTable } from '@/components/recetas/RecetasTable';
import { RECETAS_MOCK } from '@/stories/fixtures/recetas';

const meta = {
  title: 'Recetas/RecetasTable',
  component: RecetasTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    recetas: RECETAS_MOCK,
    isLoading: false,
    isError: false,
    onImprimir: () => {},
  },
} satisfies Meta<typeof RecetasTable>;

export default meta;
type Story = StoryObj<typeof RecetasTable>;

/** Recetas con estados dispares. */
export const Default: Story = {};

/** Portal del paciente: sin columnas de paciente y con el hospital emisor. */
export const PortalPaciente: Story = {
  args: { modo: 'paciente' },
};

/** Vista del médico: misma tabla con el hospital emisor debajo de cada receta. */
export const MisEmisiones: Story = {
  args: {
    mostrarHospital: true,
    onEditar: () => {},
  },
};

/** Espera de `GET /recetas`. */
export const Cargando: Story = {
  args: { isLoading: true, recetas: [] },
};

/** Sin recetas para el hospital elegido. */
export const Vacio: Story = {
  args: { recetas: [] },
};

/** Error de red con reintento. */
export const Error: Story = {
  args: { isError: true, recetas: [], onRetry: () => {} },
};

/** Acciones de edición/baja habilitadas según flags del servidor. */
export const ConAccionesMedico: Story = {
  args: {
    recetas: RECETAS_MOCK.map((receta) => ({
      ...receta,
      puedeEditar: receta.estado === 'disponible',
      puedeDarDeBaja: receta.estado === 'disponible',
      unidadesRetiradas: 0,
    })),
    onEditar: () => {},
    onDarDeBaja: () => {},
  },
};
