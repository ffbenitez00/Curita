import type { Meta, StoryObj } from '@storybook/react-vite';

import { LoteFormModal } from '@/components/farmacia/LoteFormModal';
import { FARMACOS_MOCK } from '@/stories/fixtures/farmacia';

const meta = {
  title: 'Farmacia/LoteFormModal',
  component: LoteFormModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    hospitalId: 'ho-1',
    farmacos: FARMACOS_MOCK,
    busqueda: '',
    onBusqueda: () => {},
    onSubmit: () => {},
    onLeerImagen: () => {},
    onLimpiarIA: () => {},
  },
} satisfies Meta<typeof LoteFormModal>;

export default meta;
type Story = StoryObj<typeof LoteFormModal>;

/** Alta de lote (ingreso de stock). */
export const Default: Story = {};

/** Sin resultados en la búsqueda de fármacos. */
export const SinFarmacos: Story = {
  args: { farmacos: [] },
};

/** Error del server, p. ej. 409 stock inconsistente. */
export const Error: Story = {
  args: { errorMessage: 'La cantidad disponible no puede superar la total.' },
};

/** Propuesta aparte: el formulario sigue con sus valores hasta "Usar campos". */
export const CamposLeidosPorIA: Story = {
  args: {
    iaHabilitada: true,
    camposIA: {
      gtin: '77900000000002',
      codigoLote: 'LOTE-2026-001',
      cantidad: 120,
      fechaFabricacion: '2025-01-15',
      fechaVencimiento: '2027-01-15',
      nombreFarmaco: 'Ibuprofeno (texto leído)',
    },
  },
};

/** Parcial: los datos no leídos quedan para completar a mano. */
export const CamposIAIncompletos: Story = {
  args: {
    iaHabilitada: true,
    camposIA: {
      gtin: null,
      codigoLote: null,
      cantidad: 120,
      fechaFabricacion: null,
      fechaVencimiento: '2027-01-15',
      nombreFarmaco: null,
    },
  },
};

/** Sin modelo de visión: se informa y se deja la carga manual. */
export const IASinModelo: Story = {
  args: { iaHabilitada: true, iaSinModelo: true },
};
