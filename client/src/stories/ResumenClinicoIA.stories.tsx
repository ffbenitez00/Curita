import type { Meta, StoryObj } from '@storybook/react-vite';

import { ResumenClinicoIA } from '@/components/atencion/ResumenClinicoIA';

const meta = {
  title: 'Atencion/ResumenClinicoIA',
  component: ResumenClinicoIA,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    categorias: null,
    error: null,
    sinModelo: false,
    isLoading: false,
    onGenerar: () => {},
    onDescartar: () => {},
  },
} satisfies Meta<typeof ResumenClinicoIA>;

export default meta;
type Story = StoryObj<typeof ResumenClinicoIA>;

/** Sin resumen generado: solo el bloque con la acción principal. */
export const Default: Story = {};

/** Categorías derivadas de datos ya registrados en el historial. */
export const ConResumen: Story = {
  args: {
    categorias: [
      {
        titulo: 'Consultas previas',
        items: [
          '01/05/2026 · Clínica médica: Hipertensión arterial',
          'Control estable. Se mantiene el tratamiento.',
        ],
      },
      {
        titulo: 'Medicación registrada',
        items: ['Enalapril 10 mg · 1 comprimido por día'],
      },
    ],
  },
};

/** Petición en curso: el historial completo sigue visible debajo. */
export const Generando: Story = {
  args: { isLoading: true },
};

/** El modelo no está disponible: se avisa sin ocultar el historial. */
export const SinModelo: Story = {
  args: { sinModelo: true },
};

/** Error del endpoint (permisos, gate de recepción o proveedor). */
export const ConError: Story = {
  args: {
    error:
      'El historial solo está disponible con el paciente recepcionado en este hospital.',
  },
};
