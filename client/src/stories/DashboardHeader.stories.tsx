import type { Meta, StoryObj } from '@storybook/react-vite';

import { VistaContext } from '@/context';
import {
  vistaContextMismoHospital,
  vistaContextMultiHospital,
  vistaContextUnica,
  withVista,
} from '@/stories/decorators';

import { DashboardHeader } from '@/components/dashboard/DashboardHeader';

const meta = {
  title: 'Dashboard/Header',
  component: DashboardHeader,
  parameters: { layout: 'fullscreen' },
  decorators: [withVista()],
  args: {
    persona: { nombre: 'Ana', apellido: 'Pérez', email: 'ana@curita.com' },
    minimizada: false,
    onSignOut: () => {},
    onMenuOpen: () => {},
  },
  tags: ['autodocs'],
} satisfies Meta<typeof DashboardHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Dos selectores enlazados: roles (SUPER_ADMIN, MEDICO) y hospitales
 *  (Global, Hospital Norte). La vista activa es `MEDICO · Hospital Norte`. */
export const Predeterminado: Story = {};

/** Con el sidebar en modo iconos: los selectores de vista se contraen a sus
 *  iconos. El toggle que alterna el modo ahora vive en el panel (Sidebar). */
export const Minimizada: Story = {
  args: {
    minimizada: true,
  },
};

/** Una sola vista: no se monta ningún selector de vista. */
export const VistaUnica: Story = {
  render: (args) => (
    <VistaContext.Provider value={vistaContextUnica}>
      <DashboardHeader {...args} />
    </VistaContext.Provider>
  ),
};

/** Dos roles del mismo hospital: solo se muestra el selector de rol. */
export const MultiRolMismoHospital: Story = {
  render: (args) => (
    <VistaContext.Provider value={vistaContextMismoHospital}>
      <DashboardHeader {...args} />
    </VistaContext.Provider>
  ),
};

/** El mismo rol en dos hospitales: solo se muestra el selector de hospital. */
export const MultiHospital: Story = {
  render: (args) => (
    <VistaContext.Provider value={vistaContextMultiHospital}>
      <DashboardHeader {...args} />
    </VistaContext.Provider>
  ),
};
