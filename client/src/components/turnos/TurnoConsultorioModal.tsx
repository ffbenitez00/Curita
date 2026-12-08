import { useRef, useState, type FormEvent } from 'react';

import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { formatearFechaLarga, rangoHorario } from '@/lib/turnos';
import type { Consultorio, TurnoListado } from '@/types/turno';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Turno a editar; `null` cuando el modal esta cerrado. */
  turno: TurnoListado | null;
  consultorios: Consultorio[];
  isSubmitting?: boolean;
  errorMessage?: string;
  onSubmit: (idConsultorio: string | null) => void;
  titulo?: string;
  confirmLabel?: string;
  /**
   * Permite dejar el turno sin consultorio. Recepcion lo desactiva: el turno
   * necesita un consultorio antes de pasar a la sala de espera.
   */
  permitirSinConsultorio?: boolean;
};

/**
 * Reasigna el consultorio de un turno habilitado. El servidor solo acepta
 * turnos `disponible` o `solicitado`, asi que la pagina abre este modal solo
 * para esos estados.
 */
export function TurnoConsultorioModal({
  isOpen,
  onOpenChange,
  turno,
  consultorios,
  isSubmitting = false,
  errorMessage,
  onSubmit,
  titulo = 'Consultorio del turno',
  confirmLabel = 'Guardar',
  permitirSinConsultorio = true,
}: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [seleccionado, setSeleccionado] = useState(turno?.idConsultorio ?? '');

  const opciones = [
    ...(permitirSinConsultorio
      ? [{ value: '', label: 'Sin consultorio' }]
      : []),
    ...consultorios.map((consultorio) => ({
      value: consultorio.id,
      label: `Consultorio ${consultorio.numero}`,
    })),
  ];

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    onSubmit(seleccionado || null);
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={titulo}
      description={
        turno
          ? `${formatearFechaLarga(turno.fecha)} · ${rangoHorario(
              turno.horaInicio,
              turno.horaFin,
            )}`
          : undefined
      }
      isLoading={isSubmitting}
      onConfirm={() => formRef.current?.requestSubmit()}
      confirmLabel={confirmLabel}
      confirmDisabled={!permitirSinConsultorio && !seleccionado}
    >
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        {errorMessage ? (
          <p role="alert" className="mb-3 text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}

        <Select
          name="idConsultorio"
          label="Consultorio"
          value={seleccionado}
          onChange={setSeleccionado}
          options={opciones}
        />

        {consultorios.length === 0 ? (
          <p className="mt-2 text-xs text-primary-dark/60">
            Todavía no hay consultorios. Creá uno desde la sección Consultorios
            de la agenda de turnos.
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
