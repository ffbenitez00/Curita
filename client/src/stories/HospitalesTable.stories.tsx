import type { Meta, StoryObj } from '@storybook/react-vite';

import { HospitalesTable } from '@/components/hospitales/HospitalesTable';
import {
  HOSPITALES_CON_BAJA_MOCK,
  HOSPITALES_MOCK,
} from '@/stories/fixtures/hospitales';

const meta = {
  title: 'Hospitales/HospitalesTable',
  component: HospitalesTable,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    hospitales: HOSPITALES_MOCK,
    isLoading: false,
    isError: false,
    puedeEditar: true,
    onEditar: () => {},
    puedeBajar: true,
    onBaja: () => {},
    puedeReactivar: true,
    onReactivar: () => {},
  },
} satisfies Meta<typeof HospitalesTable>;

export default meta;
type Story = StoryObj<typeof HospitalesTable>;

/** Catálogo con hospitales del sistema. */
export const Default: Story = {};

/** Espera de `GET /hospitales`. */
export const Cargando: Story = {
  args: { isLoading: true, hospitales: [] },
};

/** Fallo de `GET /hospitales`: la tabla muestra el reintento. */
export const Error: Story = {
  args: { isError: true, hospitales: [], onRetry: () => {} },
};

/** Catálogo vacío, por ejemplo antes de sembrar hospitales. */
export const Vacio: Story = {
  args: { hospitales: [] },
};

/**
 * Modo lectura (permiso `hospitales.ver` pero sin `hospitales.editar`): la
 * tabla no muestra acciones de edición.
 */
export const SoloLectura: Story = {
  args: { puedeEditar: false },
};

/**
 * Solo gestión de edición (algún rol con `hospitales.editar` pero sin
 * `hospitales.baja`): no aparece el botón de dar de baja.
 */
export const SinBaja: Story = {
  args: { puedeBajar: false, puedeReactivar: false },
};

/**
 * Catálogo con un hospital dado de baja (filtro "Dados de baja"): la fila
 * muestra el estado y la acción de reactivar en lugar de editar/baja.
 */
export const ConDadosDeBaja: Story = {
  args: { hospitales: HOSPITALES_CON_BAJA_MOCK },
};

/**
 * Sin el permiso `hospitales.baja` la reactivación no aparece aunque haya
 * hospitales de baja en el listado.
 */
export const ConBajaSinReactivar: Story = {
  args: { hospitales: HOSPITALES_CON_BAJA_MOCK, puedeReactivar: false },
};
