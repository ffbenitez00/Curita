import type { Meta, StoryObj } from '@storybook/react-vite';

import { AsignarTurnoModal } from '@/components/recepcion/AsignarTurnoModal';
import { PACIENTES_MOCK } from '@/stories/fixtures/pacientes';
import { TURNOS_MOCK } from '@/stories/fixtures/turnos';

const meta = {
  title: 'Recepcion/AsignarTurnoModal',
  component: AsignarTurnoModal,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    turno: TURNOS_MOCK[0],
    busqueda: '',
    onBuscar: () => {},
    pacientes: [],
    buscandoPacientes: false,
    onCrearPersona: async () => ({ idPersona: 'pe-nuevo' }),
    onAsignar: () => {},
    isSubmitting: false,
  },
} satisfies Meta<typeof AsignarTurnoModal>;

export default meta;
type Story = StoryObj<typeof AsignarTurnoModal>;

/** Búsqueda vacía: se pide un DNI para buscar al paciente. */
export const Default: Story = {};

/** Pacientes registrados encontrados para el DNI buscado. */
export const ConResultados: Story = {
  args: { busqueda: '30123456', pacientes: PACIENTES_MOCK },
};

/** DNI sin ficha: deriva el alta al panel de Pacientes. */
export const SinFicha: Story = {
  args: {
    busqueda: '44999999',
    permitirAltaPersona: false,
    onRegistrarPaciente: () => {},
  },
};

/** Error del servidor al asignar (turno ya tomado). */
export const Error: Story = {
  args: {
    busqueda: '30123456',
    pacientes: PACIENTES_MOCK,
    errorMessage: 'El turno ya no está disponible.',
  },
};
