import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Select } from '@/components/ui/Select';

const OPTIONS = [
  { value: 'medico', label: 'Médico' },
  { value: 'enfermero', label: 'Enfermero' },
  { value: 'farmaceuta', label: 'Farmacéutica' },
  { value: 'recepcionista', label: 'Recepcionista' },
  { value: 'auditor', label: 'Auditor' },
  { value: 'hospital_admin', label: 'Admin Hospital' },
];

const HOSPITALES = [
  { value: '1', label: 'Hospital Central' },
  { value: '2', label: 'Hospital Norte' },
  { value: '3', label: 'Hospital Sur' },
];

// El restablecimiento es una opcion mas, con value ''.
const CON_TODOS = [{ value: '', label: 'Todos' }, ...OPTIONS];

const meta = {
  title: 'Componentes/Select',
  component: Select,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof Select>;

function SelectWrapper(props: {
  options: typeof OPTIONS;
  value?: string;
  placeholder?: string;
  isDisabled?: boolean;
  errorMessage?: string;
  label: string;
  onChange: (value: string) => void;
}) {
  const [value, setValue] = useState(props.value ?? '');
  return (
    <Select
      name="test-select"
      label={props.label}
      options={props.options}
      value={value}
      onChange={(v) => {
        setValue(v);
        props.onChange(v);
      }}
      placeholder={props.placeholder}
      isDisabled={props.isDisabled}
      errorMessage={props.errorMessage}
    />
  );
}

export const Default: Story = {
  render: () => (
    <SelectWrapper label="Rol" options={OPTIONS} onChange={() => {}} />
  ),
};

export const ConValor: Story = {
  render: () => (
    <SelectWrapper
      label="Rol"
      options={CON_TODOS}
      value="medico"
      onChange={() => {}}
    />
  ),
};

export const ConPlaceholder: Story = {
  render: () => (
    <SelectWrapper
      label="Hospital"
      options={HOSPITALES}
      placeholder="Elegí un hospital"
      onChange={() => {}}
    />
  ),
};

export const Deshabilitado: Story = {
  render: () => (
    <SelectWrapper
      label="Rol"
      options={CON_TODOS}
      value="medico"
      isDisabled
      onChange={() => {}}
    />
  ),
};

export const ConError: Story = {
  render: () => (
    <SelectWrapper
      label="Rol"
      options={OPTIONS}
      errorMessage="Este campo es obligatorio"
      onChange={() => {}}
    />
  ),
};
