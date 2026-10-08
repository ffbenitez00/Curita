import type { Meta, StoryObj } from '@storybook/react-vite';

import { FarmacoFormModal } from '@/components/farmacia/FarmacoFormModal';
import { CONDICIONES_MOCK } from '@/stories/fixtures/condiciones';
import {
  EXCIPIENTES_MOCK,
  FARMACOS_MOCK,
  PRINCIPIOS_ACTIVOS_MOCK,
} from '@/stories/fixtures/farmacia';

const meta = {
  title: 'Farmacia/FarmacoFormModal',
  component: FarmacoFormModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    principiosActivos: PRINCIPIOS_ACTIVOS_MOCK,
    excipientes: EXCIPIENTES_MOCK,
    condiciones: CONDICIONES_MOCK,
    busquedaCon: {
      busqueda: '',
      onBusqueda: () => {},
      opciones: FARMACOS_MOCK,
    },
    onSubmit: () => {},
  },
} satisfies Meta<typeof FarmacoFormModal>;

export default meta;
type Story = StoryObj<typeof FarmacoFormModal>;

/** Alta de fármaco con todos los campos disponibles. */
export const Default: Story = {};

/** Con errores del server (p. ej. nombre comercial ya existente). */
export const Error: Story = {
  args: {
    errores: { nombreComercial: 'Ya existe un fármaco con ese nombre.' },
  },
};

/** Enviando: el botón de confirmación muestra el spinner. */
export const Enviando: Story = {
  args: { isSubmitting: true },
};
