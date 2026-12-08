import type { Meta, StoryObj } from '@storybook/react-vite';

import { ContraindicacionesPanel } from '@/components/condiciones/ContraindicacionesPanel';
import type { BusquedaFarmacos } from '@/components/condiciones/ContraindicacionesPanel';
import {
  CONDICIONES_MOCK,
  FARMACOS_MOCK,
} from '@/stories/fixtures/condiciones';

const busquedaBase: BusquedaFarmacos = {
  busqueda: 'paracetamol',
  onBusqueda: () => {},
  opciones: FARMACOS_MOCK,
  pagina: 1,
  totalPaginas: 1,
  onPagina: () => {},
};

const meta = {
  title: 'Condiciones/ContraindicacionesPanel',
  component: ContraindicacionesPanel,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    isOpen: true,
    onOpenChange: () => {},
    pestana: 'condicion',
    onPestanaChange: () => {},
    condiciones: CONDICIONES_MOCK,
    condicionSeleccionada: CONDICIONES_MOCK[1],
    onCondicionChange: () => {},
    idFarmacoBase: 'fa-3',
    onFarmacoBaseChange: () => {},
    base: {
      nombre: 'Paracetamol 500 mg',
      relacionados: [
        { idFarmaco: 'fa-2', nombreComercial: 'Ibuprofeno 400 mg' },
      ],
      isLoading: false,
    },
    busquedas: {
      en: {
        busqueda: 'amoxi',
        onBusqueda: () => {},
        opciones: [FARMACOS_MOCK[0]],
        pagina: 1,
        totalPaginas: 1,
        onPagina: () => {},
      },
      base: { ...busquedaBase, pagina: 1, totalPaginas: 1, onPagina: () => {} },
      con: {
        busqueda: '',
        onBusqueda: () => {},
        opciones: [],
        pagina: 1,
        totalPaginas: 1,
        onPagina: () => {},
      },
    },
    puedeGestionar: true,
    onAgregarEn: () => {},
    onQuitarEn: () => {},
    onAgregarCon: () => {},
    onQuitarCon: () => {},
  },
} satisfies Meta<typeof ContraindicacionesPanel>;

export default meta;
type Story = StoryObj<typeof ContraindicacionesPanel>;

/** Pestana fármaco × condición: la condición de Asma con sus fármacos. */
export const FarmacoPorCondicion: Story = {};

/** Pestana fármaco × fármaco: Paracetamol con Ibuprofeno relacionado. */
export const FarmacoPorFarmaco: Story = {
  args: { pestana: 'farmaco' },
};

/** Sin `condiciones.gestionar`: las listas se ven pero no se tocan. */
export const SoloLectura: Story = {
  args: { puedeGestionar: false },
};

/** Salvando un cambio: los selects y el botón de agregar quedan deshabilitados. */
export const Enviando: Story = {
  args: { isSaving: true },
};

/** El server rechazó el par (p. ej. 409 asignación duplicada). */
export const Error: Story = {
  args: { errorMessage: 'Ese fármaco ya figura como contraindicado.' },
};

/** Modal cerrado: no renderiza contenido. */
export const Cerrado: Story = {
  args: { isOpen: false },
};
