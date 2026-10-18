import type { Meta, StoryObj } from '@storybook/react-vite';

import { ToleranciaForm } from '@/components/hospitales/ToleranciaForm';

const meta = {
  title: 'Hospitales/ToleranciaForm',
  component: ToleranciaForm,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    hospitalId: '11111111-1111-4111-8111-111111111111',
    valorActual: 15,
    isLoading: false,
    isSubmitting: false,
    onGuardar: () => {},
  },
} satisfies Meta<typeof ToleranciaForm>;

export default meta;
type Story = StoryObj<typeof ToleranciaForm>;

/** Hospital con tolerancia ya configurada. */
export const Configurado: Story = {};

/** Hospital sin configurar: el campo arranca vacío con placeholder. */
export const SinConfigurar: Story = {
  args: { valorActual: null },
};

/** Espera de `GET /hospitales/:id/configuracion`. */
export const Cargando: Story = {
  args: { valorActual: null, isLoading: true },
};

/** Guardando: el botón muestra el progreso y el campo queda bloqueado. */
export const Guardando: Story = {
  args: { isSubmitting: true },
};

/** Error del server (p. ej. 404), visible sin perder el valor. */
export const ErrorServer: Story = {
  args: { errorMessage: 'No se pudo guardar. Reintentá.' },
};
