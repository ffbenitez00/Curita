import { Input } from '@heroui/react';
import { useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import type { FarmacoListado } from '@/types/farmaco';
import type { CrearLoteRequest } from '@/types/lote';
import { etiquetaFarmaco } from './etiquetaFarmaco';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  hospitalId: string;
  /** Resultado de la búsqueda de fármacos (alimentada por la página). */
  farmacos: FarmacoListado[];
  busqueda: string;
  onBusqueda: (valor: string) => void;
  isSubmitting?: boolean;
  errorMessage?: string;
  onSubmit: (payload: CrearLoteRequest) => void;
};

type Values = {
  idFarmaco: string;
  cantidad: string;
  fechaFabricacion: string;
  fechaVencimiento: string;
};

const VACIAS: Values = {
  idFarmaco: '',
  cantidad: '',
  fechaFabricacion: '',
  fechaVencimiento: '',
};

export function LoteFormModal({
  isOpen,
  onOpenChange,
  hospitalId,
  farmacos,
  busqueda,
  onBusqueda,
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState<Values>(VACIAS);
  const [errores, setErrores] = useState<Partial<Record<keyof Values, string>>>(
    {},
  );

  function handleOpenChange(abierto: boolean) {
    if (!abierto) {
      setValues(VACIAS);
      setErrores({});
    }
    onOpenChange(abierto);
  }

  const set = (campo: keyof Values, valor: string) => {
    setValues((prev) => ({ ...prev, [campo]: valor }));
    setErrores((prev) => ({ ...prev, [campo]: undefined }));
  };

  function validar(): Values | null {
    const errores_: Partial<Record<keyof Values, string>> = {};

    if (!values.idFarmaco) {
      errores_.idFarmaco = 'Elegí el fármaco del lote.';
    }
    const cantidad = Number(values.cantidad);
    if (!values.cantidad || !Number.isInteger(cantidad) || cantidad < 1) {
      errores_.cantidad = 'Ingresá un número entero mayor a cero.';
    }
    if (
      values.fechaFabricacion &&
      !/^\d{4}-\d{2}-\d{2}$/.test(values.fechaFabricacion)
    ) {
      errores_.fechaFabricacion = 'Formato de fecha inválido.';
    }
    if (
      values.fechaVencimiento &&
      !/^\d{4}-\d{2}-\d{2}$/.test(values.fechaVencimiento)
    ) {
      errores_.fechaVencimiento = 'Formato de fecha inválido.';
    }

    setErrores(errores_);
    return Object.keys(errores_).length > 0 ? null : values;
  }

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const validos = validar();
    if (!validos) return;

    onSubmit({
      hospitalId,
      idFarmaco: validos.idFarmaco,
      cantidad: Number(validos.cantidad),
      fechaFabricacion: validos.fechaFabricacion || null,
      fechaVencimiento: validos.fechaVencimiento || null,
    });
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title="Recibir lote"
      description="Ingreso de stock al depósito del hospital."
      confirmLabel="Recibir lote"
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

        <div className="space-y-2">
          <SearchField
            value={busqueda}
            onChange={onBusqueda}
            placeholder="Buscar fármacos…"
          />
          <Select
            name="idFarmaco"
            label="Fármaco"
            value={values.idFarmaco}
            onChange={(id) => set('idFarmaco', id)}
            options={farmacos.map((farmaco) => ({
              value: farmaco.id,
              label: etiquetaFarmaco(farmaco),
            }))}
            placeholder="Seleccioná un fármaco"
            errorMessage={errores.idFarmaco}
          />
        </div>

        <FormField
          name="cantidad"
          label="Cantidad recibida"
          isRequired
          errorMessage={errores.cantidad}
        >
          <Input
            type="number"
            min={1}
            value={values.cantidad}
            onChange={(e) => set('cantidad', e.target.value)}
            placeholder="120"
          />
        </FormField>

        <div className="grid grid-cols-2 gap-3">
          <FormField
            name="fechaFabricacion"
            label="Fecha de fabricación"
            errorMessage={errores.fechaFabricacion}
          >
            <Input
              type="date"
              value={values.fechaFabricacion}
              onChange={(e) => set('fechaFabricacion', e.target.value)}
            />
          </FormField>
          <FormField
            name="fechaVencimiento"
            label="Fecha de vencimiento"
            errorMessage={errores.fechaVencimiento}
          >
            <Input
              type="date"
              value={values.fechaVencimiento}
              onChange={(e) => set('fechaVencimiento', e.target.value)}
            />
          </FormField>
        </div>
      </form>
    </Modal>
  );
}
