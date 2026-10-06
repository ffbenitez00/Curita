import type { Meta, StoryObj } from '@storybook/react-vite';

import Cuenta from '@/pages/Cuenta';
import { conCuenta, sesionConClaveInicial } from '@/stories/decorators';

const meta = {
  title: 'Cuenta/CuentaPage',
  component: Cuenta,
  parameters: { layout: 'fullscreen' },
  // Sin decorator en la meta: los de story se apilan con los de meta y
  // `conCuenta` ya trae su router (dos `Router` anidados rompen).
} satisfies Meta<typeof Cuenta>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Sesion normal: arranca en la pestana Perfil, sin banner. */
export const Perfil: Story = {
  decorators: [conCuenta()],
};

/**
 * `must_change_password` en true: el banner aparece y no se puede descartar.
 * "Ir a Seguridad" lo lleva a la pestana del formulario de clave.
 */
export const ConClaveInicialObligatoria: Story = {
  decorators: [conCuenta(sesionConClaveInicial)],
};
