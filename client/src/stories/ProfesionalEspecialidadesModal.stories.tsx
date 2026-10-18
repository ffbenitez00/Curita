import type { Meta, StoryObj } from '@storybook/react-vite';

import { ProfesionalEspecialidadesModal } from '@/components/profesionales/ProfesionalEspecialidadesModal';
import {
  ESPECIALIDADES_MOCK,
  PROFESIONALES_MOCK,
} from '@/stories/fixtures/profesionales';

const meta = {
  title: 'Profesionales/ProfesionalEspecialidadesModal',
  component: ProfesionalEspecialidadesModal,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    profesional: PROFESIONALES_MOCK[0],
    especialidades: ESPECIALIDADES_MOCK,
    onAsignar: () => {},
  },
} satisfies Meta<typeof ProfesionalEspecialidadesModal>;

export default meta;
type Story = StoryObj<typeof ProfesionalEspecialidadesModal>;

/** Médico con especialidades: se ve el catálogo para asignar más. */
export const Default: Story = {};

/** Médico sin especialidades todavía. */
export const SinEspecialidades: Story = {
  args: { profesional: { ...PROFESIONALES_MOCK[1], especialidadIds: [] } },
};

/** Enfermero: no se ofrecen especialidades. */
export const NoMedico: Story = {
  args: { profesional: PROFESIONALES_MOCK[2] },
};

/** Enviando: el selector se deshabilita. */
export const Enviando: Story = {
  args: { isSubmitting: true },
};

/** El server rechazó la asignación (p. ej. 400 especialidad inválida). */
export const Error: Story = {
  args: { errorMessage: 'La especialidad indicada no existe.' },
};

/** Modal cerrado: no renderiza contenido. */
export const Cerrado: Story = {
  args: { isOpen: false },
};
