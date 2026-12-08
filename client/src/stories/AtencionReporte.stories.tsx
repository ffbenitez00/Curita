import type { Meta, StoryObj } from '@storybook/react-vite';

import { AtencionReporte } from '@/components/atencion/AtencionReporte';

const meta = {
  title: 'Atencion/AtencionReporte',
  component: AtencionReporte,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    diagnostico: 'Hipertensión arterial controlada',
    observacion:
      'Paciente estable. Se ajusta medicación y se solicita control.',
    sinDiagnostico: false,
    sinObservaciones: false,
    onDiagnosticoChange: () => {},
    onObservacionChange: () => {},
    onSinDiagnosticoChange: () => {},
    onSinObservacionesChange: () => {},
    onRedactar: () => {},
    onAplicarPropuesta: () => {},
    onDescartarPropuesta: () => {},
  },
} satisfies Meta<typeof AtencionReporte>;

export default meta;
type Story = StoryObj<typeof AtencionReporte>;

/** Reporte completo de una consulta. */
export const Default: Story = {};

/** Diagnóstico ausente: el campo queda bloqueado y con texto genérico. */
export const SinDiagnostico: Story = {
  args: {
    diagnostico: 'Sin diagnóstico',
    sinDiagnostico: true,
  },
};

/** Error de validación al intentar cerrar sin contenido clínico real. */
export const ErrorDeValidacion: Story = {
  args: {
    diagnostico: '',
    observacion: '',
    errorMessage:
      'Cargá un diagnóstico o una observación real antes de finalizar.',
  },
};

/** La propuesta se muestra aparte: el textarea conserva el texto original. */
export const PropuestaDeIA: Story = {
  args: {
    redaccionHabilitada: true,
    propuestaRedaccion:
      'Paciente estable. Se ajustó la medicación y se solicita control.',
  },
};

/** Fallo del proveedor: se informa sin tocar la observación. */
export const ErrorDeRedaccion: Story = {
  args: {
    redaccionHabilitada: true,
    errorRedaccion: 'No se pudo generar la propuesta. Revisá la observación.',
  },
};
