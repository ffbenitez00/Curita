import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '@heroui/react';
import { Modal } from '@/components/ui/Modal';

const meta = {
  title: 'Componentes/Modal',
  component: Modal,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof Modal>;

export default meta;
type Story = StoryObj<typeof Modal>;

function ModalWrapper(props: {
  children: React.ReactNode;
  title?: string;
  description?: string;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onConfirm?: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
}) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <>
      <Button onPress={() => setIsOpen(true)}>Abrir Modal</Button>
      <Modal
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        title={props.title ?? 'Título del Modal'}
        description={props.description}
        isLoading={props.isLoading}
        isError={props.isError}
        errorMessage={props.errorMessage}
        onConfirm={props.onConfirm}
        confirmLabel={props.confirmLabel}
        cancelLabel={props.cancelLabel}
      >
        {props.children}
      </Modal>
    </>
  );
}

export const Default: Story = {
  name: 'Por defecto',
  render: () => (
    <ModalWrapper
      title="Título del Modal"
      description="Descripción opcional del modal."
    >
      <p>Contenido del modal.</p>
    </ModalWrapper>
  ),
};

export const ConAcciones: Story = {
  name: 'Con acciones',
  render: () => (
    <ModalWrapper
      title="Confirmar acción"
      description="¿Estás seguro de que querés continuar?"
      onConfirm={() => alert('confirmado')}
    >
      <p>¿Estás seguro de que querés continuar?</p>
    </ModalWrapper>
  ),
};

export const Loading: Story = {
  name: 'Loading',
  render: () => (
    <ModalWrapper title="Procesando" isLoading={true}>
      <p>Este contenido no se ve mientras carga.</p>
    </ModalWrapper>
  ),
};

export const Error: Story = {
  name: 'Error',
  render: () => (
    <ModalWrapper
      title="Error"
      isError
      errorMessage="No se pudo completar la operación."
    >
      <p>Este contenido no se ve en estado de error.</p>
    </ModalWrapper>
  ),
};

export const SinFooter: Story = {
  name: 'Sin footer (solo cerrar)',
  render: () => (
    <ModalWrapper title="Solo cerrar" onConfirm={undefined}>
      <p>Modal sin botón de confirmar.</p>
    </ModalWrapper>
  ),
};
