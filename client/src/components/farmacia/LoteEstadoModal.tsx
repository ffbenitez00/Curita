import { useState } from 'react';

import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import type { EstadoLote, Lote } from '@/types/lote';

type Props = {
  lote: Lote | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Título según la acción: "Dar de baja lote" o "Descartar lote". */
  titulo: string;
  descripcion?: string;
  confirmLabel: string;
  /** Estados destino ofrecidos (p. ej. vencido/defectuoso para la baja). */
  opciones: { value: EstadoLote; label: string }[];
  isSubmitting?: boolean;
  errorMessage?: string;
  onSubmit: (estado: EstadoLote) => void;
};

export function LoteEstadoModal({
  lote,
  isOpen,
  onOpenChange,
  titulo,
  descripcion,
  confirmLabel,
  opciones,
  isSubmitting = false,
  errorMessage,
  onSubmit,
}: Props) {
  const [estado, setEstado] = useState<EstadoLote>(
    opciones[0]?.value ?? 'vencido',
  );

  if (!lote) return null;

  function handleOpenChange(abierto: boolean) {
    if (!abierto) {
      setEstado(opciones[0]?.value ?? 'vencido');
    }
    onOpenChange(abierto);
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title={titulo}
      description={
        descripcion ??
        `Lote ${lote.id.slice(0, 8)} · ${lote.idFarmaco.slice(0, 8)}`
      }
      confirmLabel={confirmLabel}
      isLoading={isSubmitting}
      onConfirm={() => onSubmit(estado)}
    >
      <div className="space-y-4">
        {errorMessage ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}

        <Select
          name="estado"
          label="Nuevo estado"
          value={estado}
          onChange={(valor) => setEstado(valor as EstadoLote)}
          options={opciones}
          isDisabled={isSubmitting}
        />
      </div>
    </Modal>
  );
}
