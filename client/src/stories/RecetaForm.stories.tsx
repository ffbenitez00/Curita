import type { Meta, StoryObj } from '@storybook/react-vite';

import { RecetaForm } from '@/components/recetas/RecetaForm';
import { FARMACOS_MOCK } from '@/stories/fixtures/farmacia';

const noop = () => {};

const meta = {
  title: 'Recetas/RecetaForm',
  component: RecetaForm,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: noop,
    paciente: {
      idPersona: 'pac-1',
      nombre: 'María',
      apellido: 'González',
    },
    idPersonaMedico: 'med-1',
    hospitalId: 'ho-1',
    farmacos: FARMACOS_MOCK,
    busqueda: '',
    onBusqueda: noop,
    isSubmitting: false,
    onSubmit: noop,
  },
} satisfies Meta<typeof RecetaForm>;

export default meta;
type Story = StoryObj<typeof RecetaForm>;

/** Formulario vacío listo para emitir una receta. */
export const Default: Story = {};

/** Error global devuelto por el servidor (p. ej. 400 PACIENTE_INVALIDO). */
export const Error: Story = {
  args: {
    errorMessage: 'El paciente indicado no existe.',
  },
};

/** Enviando: el modal muestra el spinner. */
export const Enviando: Story = {
  args: {
    isSubmitting: true,
  },
};

/** Sin paciente: el formulario avisa que hay que elegirlo. */
export const SinPaciente: Story = {
  args: {
    paciente: null,
  },
};

/** Modo edición: precarga datos de una receta propia sin retiros. */
export const Edicion: Story = {
  args: {
    modo: 'editar',
    receta: {
      idFarmaco: 'f1',
      unidades: 20,
      dosis: '1 comprimido cada 8 horas',
      descripcion: 'Completar tratamiento.',
      fechaVencimiento: '2027-01-10',
    },
    onSubmitEdicion: noop,
  },
};
