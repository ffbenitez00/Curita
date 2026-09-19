import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import {
  Button,
  Card,
  Dropdown,
  FieldError,
  Form,
  Input,
  Label,
  TextField,
} from '@heroui/react';

const tiposDeConsulta = [
  { id: 'general', label: 'Consulta general' },
  { id: 'virtual', label: 'Atención virtual' },
  { id: 'domicilio', label: 'Visita a domicilio' },
];

function FormularioDeTurno() {
  const [tipo, setTipo] = useState('general');

  const tipoSeleccionado =
    tiposDeConsulta.find((consulta) => consulta.id === tipo)?.label ??
    'Seleccioná una opción';

  return (
    <Card className="w-96">
      <Card.Header>
        <Card.Title>Agendar turno</Card.Title>
        <Card.Description>
          Completá los datos para reservar una consulta.
        </Card.Description>
      </Card.Header>
      <Card.Content>
        <Form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            console.log('Turno solicitado:', { tipo });
          }}
        >
          <TextField name="nombre" isRequired>
            <Label>Nombre y apellido</Label>
            <Input placeholder="Ana Pérez" />
            <FieldError />
          </TextField>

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
            <Input placeholder="ana@email.com" />
            <FieldError />
          </TextField>

          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Tipo de consulta</span>
            <Dropdown>
              <Button variant="secondary" className="w-full justify-between">
                {tipoSeleccionado}
              </Button>
              <Dropdown.Popover className="min-w-[18rem]">
                <Dropdown.Menu
                  selectionMode="single"
                  selectedKeys={[tipo]}
                  onSelectionChange={(keys) => {
                    const [seleccion] = Array.from(keys);
                    if (seleccion != null) {
                      setTipo(String(seleccion));
                    }
                  }}
                >
                  {tiposDeConsulta.map((consulta) => (
                    <Dropdown.Item
                      key={consulta.id}
                      id={consulta.id}
                      textValue={consulta.label}
                    >
                      <Label>{consulta.label}</Label>
                      <Dropdown.ItemIndicator />
                    </Dropdown.Item>
                  ))}
                </Dropdown.Menu>
              </Dropdown.Popover>
            </Dropdown>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="submit" variant="primary" className="flex-1">
              Reservar
            </Button>
            <Button type="reset" variant="ghost">
              Cancelar
            </Button>
          </div>
        </Form>
      </Card.Content>
    </Card>
  );
}

const meta = {
  title: 'Ejemplos/Formulario con Dropdown',
  component: FormularioDeTurno,
  parameters: {
    layout: 'centered',
  },
} satisfies Meta<typeof FormularioDeTurno>;

export default meta;
type Story = StoryObj<typeof meta>;

export const PorDefecto: Story = {};
