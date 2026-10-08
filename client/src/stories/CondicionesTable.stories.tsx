import type { Meta, StoryObj } from '@storybook/react-vite';

import { CondicionesTable } from '@/components/condiciones/CondicionesTable';
import { CONDICIONES_MOCK } from '@/stories/fixtures/condiciones';

const meta = {
  title: 'Condiciones/CondicionesTable',
  component: CondicionesTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    condiciones: CONDICIONES_MOCK,
    isLoading: false,
    isError: false,
    puedeGestionar: true,
    onEditar: () => {},
    onDarDeBaja: () => {},
  },
} satisfies Meta<typeof CondicionesTable>;

export default meta;
type Story = StoryObj<typeof CondicionesTable>;

/** Catálogo con condiciones y un adelanto de sus fármacos contraindicados. */
export const Default: Story = {};

/** Espera de `GET /condiciones`. */
export const Cargando: Story = {
  args: { isLoading: true, condiciones: [] },
};

/** Fallo de `GET /condiciones`: la tabla muestra el reintento. */
export const Error: Story = {
  args: { isError: true, condiciones: [], onRetry: () => {} },
};

/** Catálogo vacío, por ejemplo antes de sembrar condiciones. */
export const Vacio: Story = {
  args: { condiciones: [] },
};

/**
 * Modo lectura (p. ej. `MEDICO` con `condiciones.ver` pero sin
 * `condiciones.gestionar`): la tabla no muestra acciones.
 */
export const SoloLectura: Story = {
  args: { puedeGestionar: false },
};
