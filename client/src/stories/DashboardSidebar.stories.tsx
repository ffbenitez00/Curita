import type { Meta, StoryObj } from '@storybook/react-vite';

import { Sidebar } from '@/components/dashboard/Sidebar';
import { withVistaYSesion } from '@/stories/decorators';

const meta = {
  title: 'Dashboard/Sidebar',
  component: Sidebar,
  parameters: { layout: 'fullscreen' },
  args: {
    onToggleMinimizada: () => {},
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Predeterminado: Story = {
  decorators: [withVistaYSesion()],
  args: {
    open: false,
  },
};

/**
 * Sin permisos del catalogo: la nav se reduce a los items de acceso general
 * (Dashboard y Configuración). Es lo que ve un rol al que le faltan permisos.
 */
export const SinPermisos: Story = {
  decorators: [withVistaYSesion([])],
  args: {
    open: false,
  },
};

/** Cajon movil cerrado: solo se ve el backdrop invisible, nada mas. */
export const MovilCerrada: Story = {
  decorators: [withVistaYSesion()],
  parameters: {
    viewport: { defaultViewport: 'mobile2' },
  },
  args: {
    open: false,
  },
};

/** Cajon movil abierto desde la hamburguesa del header. */
export const MovilAbierta: Story = {
  decorators: [withVistaYSesion()],
  parameters: {
    viewport: { defaultViewport: 'mobile2' },
  },
  args: {
    open: true,
    onClose: () => {},
  },
};

/** Modo iconos de escritorio: `w-16`, labels en `title`/`sr-only`, sin
 *  títulos de grupo. El toggle que lo alterna vive en el header del panel. */
export const Minimizada: Story = {
  decorators: [withVistaYSesion()],
  args: {
    open: false,
    minimizada: true,
  },
};
