import type { Meta, StoryObj } from '@storybook/react-vite';

import { HistorialClinico } from '@/components/historial/HistorialClinico';
import {
  HISTORIAL_CLINICO_MOCK,
  HISTORIAL_COMPLETO_MOCK,
} from '@/stories/fixtures/historial';

const meta = {
  title: 'Historial/HistorialClinico',
  component: HistorialClinico,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    historial: HISTORIAL_CLINICO_MOCK,
    alcance: 'clinico',
    onImprimir: () => {},
    onVolver: () => {},
  },
} satisfies Meta<typeof HistorialClinico>;

export default meta;
type Story = StoryObj<typeof HistorialClinico>;

export const Clinico: Story = {};

export const Completo: Story = {
  args: {
    historial: HISTORIAL_COMPLETO_MOCK,
    alcance: 'completo',
    puedeCambiarAlcance: true,
    onAlcanceChange: () => {},
  },
};

export const Paciente: Story = {
  args: {
    historial: HISTORIAL_CLINICO_MOCK,
    alcance: 'clinico',
    titulo: 'Mi historial clínico',
    volverLabel: 'Volver al dashboard',
    puedeCambiarAlcance: false,
  },
};

export const SinDatos: Story = {
  args: {
    historial: {
      ...HISTORIAL_CLINICO_MOCK,
      turnos: [],
      condiciones: [],
      estudios: [],
      recetas: [],
    },
  },
};
