import type { Meta, StoryObj } from '@storybook/react-vite';

import { DispensarPanel } from '@/components/farmacia/DispensarPanel';
import { RECETAS_MOCK } from '@/stories/fixtures/recetas';
import type { StockLote } from '@/types/lote';
import type { Paciente } from '@/types/paciente';

const PACIENTE: Paciente = {
  idPersona: 'pac-1',
  nombre: 'María',
  apellido: 'González',
  numeroDocumento: 30123456,
  fechaNacimiento: '1990-05-20',
  sexo: 'Femenino',
  telefono: null,
  email: null,
  domicilio: null,
  obraSocial: 'OSDE',
};

const OTRO_PACIENTE: Paciente = {
  ...PACIENTE,
  idPersona: 'pac-2',
  nombre: 'Juan',
  apellido: 'Pereyra',
  numeroDocumento: 28456789,
};

const RECETA_DISPONIBLE = RECETAS_MOCK[0];

const STOCK: StockLote[] = [
  {
    id: 'a1b2c3d4-0000-0000-0000-000000000001',
    codigoLote: 'AMOX-2026-001',
    fechaVencimiento: '2027-03-01',
    cantidadDisponible: 90,
  },
  {
    id: 'a1b2c3d4-0000-0000-0000-000000000004',
    codigoLote: 'AMOX-2025-002',
    fechaVencimiento: null,
    cantidadDisponible: 40,
  },
];

const noop = () => {};

const meta = {
  title: 'Farmacia/DispensarPanel',
  component: DispensarPanel,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    pacientes: [],
    buscandoPacientes: false,
    buscoPacientes: false,
    paciente: null,
    onBuscar: noop,
    onSeleccionarPaciente: noop,
    onCambiarPaciente: noop,
    recetas: [],
    cargandoRecetas: false,
    receta: null,
    onSeleccionarReceta: noop,
    lotes: [],
    cargandoLotes: false,
    lote: null,
    onSeleccionarLote: noop,
    enviando: false,
    onConfirmar: noop,
  },
} satisfies Meta<typeof DispensarPanel>;

export default meta;
type Story = StoryObj<typeof DispensarPanel>;

/** Estado inicial: solo el buscador de DNI. */
export const Inicio: Story = {};

/** Resultados de la búsqueda por DNI, sin paciente elegido aún. */
export const Resultados: Story = {
  args: {
    buscoPacientes: true,
    pacientes: [PACIENTE, OTRO_PACIENTE],
  },
};

/** Paciente elegido con sus recetas disponibles. */
export const PacienteElegido: Story = {
  args: {
    paciente: PACIENTE,
    recetas: [RECETA_DISPONIBLE],
  },
};

/** Receta y lote elegidos: aparece el formulario de cantidad. */
export const LoteElegido: Story = {
  args: {
    paciente: PACIENTE,
    recetas: [RECETA_DISPONIBLE],
    receta: RECETA_DISPONIBLE,
    lotes: STOCK,
    lote: STOCK[0],
  },
};

/** Enviando: el botón muestra el spinner. */
export const Enviando: Story = {
  args: {
    ...LoteElegido.args,
    enviando: true,
  },
};

/** Error del server, p. ej. 409 STOCK_INSUFICIENTE. */
export const Error: Story = {
  args: {
    ...LoteElegido.args,
    errorMessage: 'La cantidad solicitada supera el stock disponible.',
  },
};

/** Sin stock del fármaco recetado en el hospital. */
export const SinStock: Story = {
  args: {
    paciente: PACIENTE,
    recetas: [RECETA_DISPONIBLE],
    receta: RECETA_DISPONIBLE,
    lotes: [],
  },
};
