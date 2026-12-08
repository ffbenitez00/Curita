import type { Meta, StoryObj } from '@storybook/react-vite';

import { TandaFormModal } from '@/components/turnos/TandaFormModal';
import {
  CONSULTORIOS_MOCK,
  ESPECIALIDADES_TURNO_MOCK,
  MEDICOS_TANDA_MOCK,
} from '@/stories/fixtures/turnos';

const meta = {
  title: 'Turnos/TandaFormModal',
  component: TandaFormModal,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    medicos: MEDICOS_TANDA_MOCK,
    especialidades: ESPECIALIDADES_TURNO_MOCK,
    consultorios: CONSULTORIOS_MOCK,
    onSubmit: () => {},
  },
} satisfies Meta<typeof TandaFormModal>;

export default meta;
type Story = StoryObj<typeof TandaFormModal>;

/** Formulario listo para programar una tanda. */
export const Default: Story = {};

/** Sin médicos activos en el hospital. */
export const SinMedicos: Story = {
  args: { medicos: [] },
};

/** Sin consultorios: se ofrece crear uno al vuelo. */
export const SinConsultorios: Story = {
  args: { consultorios: [] },
};

/** Error global del servidor (por ejemplo, médico no habilitado). */
export const ErrorDelServidor: Story = {
  args: {
    errorMessage: 'El médico no está habilitado en la especialidad elegida.',
  },
};

/** Enviando: el modal reemplaza el cuerpo por el spinner. */
export const Enviando: Story = {
  args: { isSubmitting: true },
};
