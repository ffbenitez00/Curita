import type { Meta, StoryObj } from '@storybook/react-vite';
import { Input } from '@heroui/react';
import { FormField } from '@/components/ui/FormField';

const meta = {
  title: 'Componentes/FormField',
  component: FormField,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  name: 'Por defecto',
  args: {
    name: 'nombre',
    label: 'Nombre',
    children: <Input placeholder="Tu nombre" />,
  },
};

export const ConDescripcion: Story = {
  name: 'Con descripción',
  args: {
    name: 'email',
    label: 'Correo electrónico',
    description: 'Nunca compartiremos tu correo.',
    children: <Input type="email" placeholder="tu@email.com" />,
  },
};

export const Requerido: Story = {
  name: 'Requerido',
  args: {
    name: 'apellido',
    label: 'Apellido',
    isRequired: true,
    children: <Input placeholder="Tu apellido" />,
  },
};

export const ConError: Story = {
  name: 'Con error',
  args: {
    name: 'email',
    label: 'Correo electrónico',
    isRequired: true,
    // Controlado: HeroUI Input reenvía value y defaultValue al <input>, y React
    // rechaza que coexistan.
    children: (
      <Input
        type="email"
        placeholder="tu@email.com"
        value="no-es-un-email"
        onChange={() => {}}
      />
    ),
    errorMessage: 'El correo no tiene un formato válido.',
  },
};

export const Select: Story = {
  name: 'Con Select',
  args: {
    name: 'rol',
    label: 'Rol',
    children: (
      <select className="focus:ring-primary w-full rounded-lg border border-border bg-pure-white px-3 py-2 text-sm outline-none focus:ring-2">
        <option value="">Seleccioná un rol</option>
        <option value="medico">Médico</option>
        <option value="enfermero">Enfermero</option>
        <option value="farmaceuta">Farmacéutico</option>
      </select>
    ),
  },
};
