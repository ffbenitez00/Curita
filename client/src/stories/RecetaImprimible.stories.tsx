import type { Meta, StoryObj } from '@storybook/react-vite';

import { RecetaImprimible } from '@/components/recetas/RecetaImprimible';
import { RECETA_DETALLE_MOCK } from '@/stories/fixtures/recetas';

const meta = {
  title: 'Recetas/RecetaImprimible',
  component: RecetaImprimible,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    detalle: RECETA_DETALLE_MOCK,
    isLoading: false,
    isError: false,
    onVolver: () => {},
  },
} satisfies Meta<typeof RecetaImprimible>;

export default meta;
type Story = StoryObj<typeof RecetaImprimible>;

/** La hoja de una receta emitida, con logo y datos del hospital. */
export const Default: Story = {};

/** Sin logo institucional: el encabezado cae a las iniciales del hospital. */
export const SinLogo: Story = {
  args: {
    detalle: {
      ...RECETA_DETALLE_MOCK,
      hospital: { ...RECETA_DETALLE_MOCK.hospital, cuit: '99999999999' },
    },
  },
};

/** Hospital con datos de contacto incompletos (sin teléfono ni domicilio). */
export const HospitalMinimo: Story = {
  args: {
    detalle: {
      ...RECETA_DETALLE_MOCK,
      hospital: {
        id: 'ho-2',
        nombre: 'Sanatorio del Sur',
        cuit: '30712345698',
        telefono: null,
        direccion: null,
        ciudad: null,
        provincia: null,
      },
    },
  },
};

/** Espera de `GET /recetas/:id`. */
export const Cargando: Story = {
  args: { detalle: undefined, isLoading: true },
};

/** La receta no existe o quedó fuera de alcance. */
export const Error: Story = {
  args: { detalle: undefined, isError: true, onRetry: () => {} },
};
