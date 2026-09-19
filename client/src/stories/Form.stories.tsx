import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  Button,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  TextField,
} from '@heroui/react';

const meta = {
  title: 'Componentes/Form',
  component: Form,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Form>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Basico: Story = {
  name: 'Básico',
  render: () => (
    <Form className="w-80 space-y-4">
      <TextField name="nombre" isRequired>
        <Label>Nombre</Label>
        <Input placeholder="Tu nombre" />
        <FieldError />
      </TextField>
      <TextField name="email" type="email" isRequired>
        <Label>Correo electrónico</Label>
        <Input placeholder="tu@email.com" />
        <Description>Nunca compartiremos tu correo.</Description>
        <FieldError />
      </TextField>
      <Button type="submit" variant="primary" className="w-full">
        Enviar
      </Button>
      <Button type="reset" variant="ghost" className="w-full">
        Limpiar
      </Button>
    </Form>
  ),
};

export const ConValidacion: Story = {
  name: 'Con validación',
  render: () => (
    <Form
      className="w-80 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        console.log('Formulario válido');
      }}
    >
      <TextField
        name="email"
        type="email"
        isRequired
        validate={(value) =>
          /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(value))
            ? null
            : 'Ingresá un correo válido.'
        }
      >
        <Label>Correo electrónico</Label>
        <Input placeholder="tu@email.com" />
        <FieldError />
      </TextField>
      <Button type="submit" variant="primary" className="w-full">
        Enviar
      </Button>
    </Form>
  ),
};
