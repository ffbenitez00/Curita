import { Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import type { Lote, RegistrarRetiroRequest } from '@/types/lote';

type Props = {
  lote: Lote | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  hospitalId: string;
  isSubmitting?: boolean;
  errorMessage?: string;
  onSubmit: (payload: RegistrarRetiroRequest) => void;
};

function hoy(): string {
  return new Date().toISOString().slice(0, 10);
}

export function RetiroModal({
  lote,
  isOpen,
  onOpenChange,
  hospitalId,
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [cantidad, setCantidad] = useState('');
  const [fechaRetiro, setFechaRetiro] = useState(hoy);
  const [observacion, setObservacion] = useState('');
  const [errorCantidad, setErrorCantidad] = useState<string>();

  if (!lote) return null;
  const loteActivo: Lote = lote;

  function handleOpenChange(abierto: boolean) {
    if (!abierto) {
      setCantidad('');
      setFechaRetiro(hoy());
      setObservacion('');
      setErrorCantidad(undefined);
    }
    onOpenChange(abierto);
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const valor = Number(cantidad);
    if (!cantidad || !Number.isInteger(valor) || valor < 1) {
      setErrorCantidad('Ingresá un número entero mayor a cero.');
      return;
    }
    if (valor > loteActivo.cantidadDisponible) {
      setErrorCantidad(
        `El lote tiene ${loteActivo.cantidadDisponible} unidades disponibles.`,
      );
      return;
    }

    onSubmit({
      hospitalId,
      cantidad: valor,
      fechaRetiro: fechaRetiro || hoy(),
      observacion: observacion.trim() || null,
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title="Despachar lote"
      description={`Retiro de stock del lote (${loteActivo.id.slice(0, 8)}).`}
      confirmLabel="Registrar retiro"
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
    >
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        {errorMessage ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}

        <FormField
          name="cantidad"
          label="Cantidad a retirar"
          isRequired
          description={`Disponible: ${loteActivo.cantidadDisponible} unidades.`}
          errorMessage={errorCantidad}
        >
          <Input
            type="number"
            min={1}
            max={loteActivo.cantidadDisponible}
            value={cantidad}
            onChange={(e) => {
              setCantidad(e.target.value);
              setErrorCantidad(undefined);
            }}
            placeholder="1"
          />
        </FormField>

        <FormField name="fechaRetiro" label="Fecha del retiro" isRequired>
          <Input
            type="date"
            value={fechaRetiro}
            onChange={(e) => setFechaRetiro(e.target.value)}
          />
        </FormField>

        <FormField name="observacion" label="Observación">
          <Input
            value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            maxLength={2000}
          />
        </FormField>
      </form>
    </Modal>
  );
}
