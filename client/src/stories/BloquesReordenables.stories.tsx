import type { Meta, StoryObj } from '@storybook/react-vite';

import { BloquesReordenables } from '@/components/ui/BloquesReordenables';

function BloqueDemo({
  titulo,
  descripcion,
}: {
  titulo: string;
  descripcion: string;
}) {
  return (
    <section className="rounded-xl border border-border bg-pure-white p-6 shadow-sm">
      <h2 className="text-base font-semibold">{titulo}</h2>
      <p className="mt-1 text-sm text-primary-dark/60">{descripcion}</p>
    </section>
  );
}

const meta = {
  title: 'Componentes/BloquesReordenables',
  component: BloquesReordenables,
  parameters: { layout: 'padded' },
  tags: ['autodocs'],
  args: {
    storageKey: 'curita.storybook.bloques',
    bloques: [
      {
        id: 'turnos',
        etiqueta: 'Turnos y visitas',
        contenido: (
          <BloqueDemo
            titulo="Turnos y visitas"
            descripcion="Arrastrá el handle de la esquina para mover este bloque."
          />
        ),
      },
      {
        id: 'estudios',
        etiqueta: 'Condiciones y estudios',
        contenido: (
          <BloqueDemo
            titulo="Condiciones y estudios"
            descripcion="El orden se recuerda en localStorage si se pasa storageKey."
          />
        ),
      },
      {
        id: 'recetas',
        etiqueta: 'Recetas y retiros',
        contenido: (
          <BloqueDemo
            titulo="Recetas y retiros"
            descripcion="Con teclado, enfocá el handle y usá las flechas arriba/abajo."
          />
        ),
      },
    ],
  },
} satisfies Meta<typeof BloquesReordenables>;

export default meta;
type Story = StoryObj<typeof BloquesReordenables>;

export const Default: Story = {};
