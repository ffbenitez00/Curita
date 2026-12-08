import type { Meta, StoryObj } from '@storybook/react-vite';

import { VerificarEstudioModal } from '@/components/estudios/VerificarEstudioModal';
import {
  CONDICIONES_MOCK,
  ESTUDIO_DETALLE_MOCK,
  ESTUDIOS_MOCK,
} from '@/stories/fixtures/estudios';

const PENDIENTE = ESTUDIOS_MOCK[0];
const EN_REVISION = ESTUDIOS_MOCK[1];

const meta = {
  title: 'Estudios/VerificarEstudioModal',
  component: VerificarEstudioModal,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
  args: {
    estudio: PENDIENTE,
    isOpen: true,
    onOpenChange: () => {},
    puedeVerificar: true,
    condiciones: [],
    isLoadingCondiciones: false,
    isSubmitting: false,
    onRegistrarEstado: () => {},
  },
} satisfies Meta<typeof VerificarEstudioModal>;

export default meta;
type Story = StoryObj<typeof VerificarEstudioModal>;

/** Estudio pendiente: la accion disponible es iniciar la revision. */
export const Pendiente: Story = {};

/** Estudio en revision: se puede aprobar o rechazar. */
export const EnRevision: Story = {
  args: { estudio: EN_REVISION, condiciones: CONDICIONES_MOCK },
};

/** Detalle cargado: archivos, condiciones declaradas e historial. */
export const ConDetalle: Story = {
  args: {
    estudio: EN_REVISION,
    detalle: ESTUDIO_DETALLE_MOCK,
    condiciones: CONDICIONES_MOCK,
    onDescargar: () => {},
  },
};

/** Verificador sin permiso: solo lectura. */
export const SoloLectura: Story = {
  args: {
    estudio: EN_REVISION,
    puedeVerificar: false,
    condiciones: CONDICIONES_MOCK,
  },
};

/** Error del server al mover el estado. */
export const ConError: Story = {
  args: {
    estudio: EN_REVISION,
    errorMessage: 'No se puede pasar de "aceptado" a "rechazado".',
  },
};
