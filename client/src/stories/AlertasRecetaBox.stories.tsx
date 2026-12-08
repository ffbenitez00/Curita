import type { Meta, StoryObj } from '@storybook/react-vite';

import { AlertasRecetaBox } from '@/components/recetas/AlertasRecetaBox';

const meta = {
  title: 'Recetas/AlertasRecetaBox',
  component: AlertasRecetaBox,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    alertas: null,
    isLoading: false,
    isError: false,
    tieneFarmaco: true,
  },
} satisfies Meta<typeof AlertasRecetaBox>;

export default meta;
type Story = StoryObj<typeof AlertasRecetaBox>;

/** El fármaco no tiene contraindicaciones ni interacciones activas. */
export const SinAlertas: Story = {
  args: { alertas: { condiciones: [], recetas: [] } },
};

/** Condición vigente e interacción con una receta activa. */
export const ConAlertas: Story = {
  args: {
    alertas: {
      condiciones: [
        { id: 'c1', nombre: 'Insuficiencia renal crónica' },
        { id: 'c2', nombre: 'Embarazo' },
      ],
      recetas: [
        {
          id: 'r1',
          idFarmaco: 'f1',
          farmacoNombre: 'Ibuprofeno',
          fechaVencimiento: '2026-12-31',
          dosis: '1 comprimido cada 8 horas',
          unidadesPendientes: 12,
        },
      ],
    },
  },
};

/** Todavía no se eligió un fármaco. */
export const SinFarmaco: Story = {
  args: { tieneFarmaco: false },
};

/** Consulta de alertas en curso. */
export const Cargando: Story = {
  args: { isLoading: true },
};

/** No se pudo verificar la seguridad: el panel no debe mostrar “sin alertas”. */
export const ErrorConsulta: Story = {
  args: { isError: true },
};
