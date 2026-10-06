import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { SearchField } from '@/components/ui/SearchField';

const meta = {
  title: 'Componentes/SearchField',
  component: SearchField,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof SearchField>;

export default meta;
type Story = StoryObj<typeof SearchField>;

function SearchFieldWrapper(props: {
  value: string;
  onChange: (value: string) => void;
  onSearch?: (value: string) => void;
  placeholder?: string;
  isLoading?: boolean;
}) {
  const [value, setValue] = useState(props.value);
  return (
    <div style={{ width: '400px' }}>
      <SearchField
        value={value}
        onChange={(v) => {
          setValue(v);
          props.onChange(v);
        }}
        onSearch={props.onSearch}
        placeholder={props.placeholder}
        isLoading={props.isLoading}
      />
      <p className="mt-2 text-sm text-primary-dark/60">Valor: "{value}"</p>
    </div>
  );
}

export const Default: Story = {
  name: 'Por defecto',
  render: () => (
    <SearchFieldWrapper
      value=""
      onChange={() => {}}
      onSearch={(v) => console.log('Buscar:', v)}
    />
  ),
};

export const ConValor: Story = {
  name: 'Con valor inicial',
  render: () => (
    <SearchFieldWrapper
      value="ana"
      onChange={() => {}}
      onSearch={(v) => console.log('Buscar:', v)}
    />
  ),
};

export const ConPlaceholder: Story = {
  name: 'Placeholder personalizado',
  render: () => (
    <SearchFieldWrapper
      value=""
      onChange={() => {}}
      placeholder="Buscar paciente..."
      onSearch={(v) => console.log('Buscar:', v)}
    />
  ),
};

export const Loading: Story = {
  name: 'Cargando',
  render: () => (
    <SearchFieldWrapper
      value="ana"
      onChange={() => {}}
      isLoading
      onSearch={(v) => console.log('Buscar:', v)}
    />
  ),
};

export const ConOnSearch: Story = {
  name: 'Con callback onSearch (Enter)',
  render: () => (
    <SearchFieldWrapper
      value=""
      onChange={() => {}}
      onSearch={(v) => alert(`Buscando: "${v}"`)}
    />
  ),
};
