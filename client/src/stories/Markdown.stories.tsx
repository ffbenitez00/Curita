import type { Meta, StoryObj } from '@storybook/react-vite';
import { MemoryRouter } from 'react-router';

import { Markdown } from '@/components/ui/Markdown';
import type { RutaIA } from '@/types/ia';

const rutas: RutaIA[] = [
  {
    id: '/dashboard/turnos',
    titulo: 'Turnos',
    descripcion: 'Agenda del hospital.',
    permiso: 'turnos.ver',
    roles: null,
  },
];

const meta = {
  title: 'UI/Markdown',
  component: Markdown,
  decorators: [
    (Story) => (
      <MemoryRouter>
        <div className="max-w-xl rounded-lg border border-border bg-pure-white p-4">
          <Story />
        </div>
      </MemoryRouter>
    ),
  ],
  args: {
    rutas,
    contenido: [
      '**Pasos** para programar turnos:',
      '',
      '1. Entrá a [Turnos](/dashboard/turnos).',
      '2. Elegí la tanda y confirmá.',
      '',
      '- Verificá el consultorio.',
      '- Revisá los horarios.',
      '',
      '`No se guarda nada automáticamente.`',
    ].join('\n'),
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Markdown>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ListasYNegritas: Story = {};

export const EnlacesSeMuestranComoTexto: Story = {
  args: {
    contenido: 'Visitá [Hospitales](/dashboard/hospitales) para seguir.',
  },
};
