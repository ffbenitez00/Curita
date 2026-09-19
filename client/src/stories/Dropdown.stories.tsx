import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  Button,
  Description,
  Dropdown,
  Header,
  Kbd,
  Label,
  Separator,
} from '@heroui/react';

const meta = {
  title: 'Componentes/Dropdown',
  component: Dropdown,
  parameters: {
    layout: 'centered',
  },
  args: {
    children: null,
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Dropdown>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Basico: Story = {
  name: 'Básico',
  render: () => (
    <Dropdown>
      <Button variant="primary">Acciones</Button>
      <Dropdown.Popover>
        <Dropdown.Menu
          onAction={(key) => console.log(`Seleccionado: ${String(key)}`)}
        >
          <Dropdown.Item id="nuevo" textValue="Nuevo archivo">
            <Label>Nuevo archivo</Label>
          </Dropdown.Item>
          <Dropdown.Item id="copiar" textValue="Copiar enlace">
            <Label>Copiar enlace</Label>
          </Dropdown.Item>
          <Dropdown.Item id="editar" textValue="Editar archivo">
            <Label>Editar archivo</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  ),
};

export const ConDescripcionesYAtajos: Story = {
  name: 'Con descripciones y atajos',
  render: () => (
    <Dropdown>
      <Button variant="secondary">Opciones</Button>
      <Dropdown.Popover className="min-w-64">
        <Dropdown.Menu>
          <Dropdown.Section>
            <Header>Edición</Header>
            <Dropdown.Item id="renombrar" textValue="Renombrar">
              <Label>Renombrar</Label>
              <Description>Cambiar el nombre del archivo</Description>
              <Kbd slot="keyboard">F2</Kbd>
            </Dropdown.Item>
            <Dropdown.Item id="duplicar" textValue="Duplicar">
              <Label>Duplicar</Label>
              <Description>Crear una copia del archivo</Description>
              <Kbd slot="keyboard">Ctrl + D</Kbd>
            </Dropdown.Item>
          </Dropdown.Section>
          <Separator />
          <Dropdown.Item id="eliminar" textValue="Eliminar" variant="danger">
            <Label>Eliminar</Label>
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  ),
};

export const ConSeleccion: Story = {
  name: 'Con selección',
  render: () => (
    <Dropdown>
      <Button variant="secondary">Elegir prioridad</Button>
      <Dropdown.Popover>
        <Dropdown.Menu selectionMode="single" defaultSelectedKeys={['media']}>
          <Dropdown.Item id="baja" textValue="Baja">
            <Label>Baja</Label>
            <Dropdown.ItemIndicator />
          </Dropdown.Item>
          <Dropdown.Item id="media" textValue="Media">
            <Label>Media</Label>
            <Dropdown.ItemIndicator />
          </Dropdown.Item>
          <Dropdown.Item id="alta" textValue="Alta">
            <Label>Alta</Label>
            <Dropdown.ItemIndicator />
          </Dropdown.Item>
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  ),
};
