import { AsyncState } from '@/components/dashboard/AsyncState';
import { Modal } from '@/components/ui/Modal';
import { formatearFechaCorta, rangoHorario } from '@/lib/turnos';
import type { Visita } from '@/types/turno';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Nombre del paciente cuyo historial se muestra. */
  pacienteNombre: string | null;
  visitas: Visita[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
};

/** Historial operativo de visitas de un paciente (`GET /visitas`). */
export function HistorialVisitasModal({
  isOpen,
  onOpenChange,
  pacienteNombre,
  visitas,
  isLoading,
  isError,
  onRetry,
}: Props) {
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Historial de visitas"
      description={pacienteNombre ?? undefined}
      cancelLabel="Cerrar"
    >
      <AsyncState
        isLoading={isLoading}
        isError={isError}
        isEmpty={visitas.length === 0}
        emptyMessage="El paciente no tiene visitas registradas."
        errorMessage="No se pudo cargar el historial de visitas."
        onRetry={onRetry}
      >
        <ul className="space-y-2">
          {visitas.map((visita) => (
            <li
              key={visita.id}
              className="rounded-lg border border-border bg-pure-white p-3"
            >
              <p className="text-sm font-medium">
                {formatearFechaCorta(visita.fecha)} ·{' '}
                {rangoHorario(visita.horaInicio, visita.horaFin)}
              </p>
              <p className="text-xs text-primary-dark/60">
                {visita.medicoApellido}, {visita.medicoNombre} ·{' '}
                {visita.especialidadNombre}
              </p>
              {visita.diagnostico ? (
                <p className="mt-1 text-sm">
                  <span className="font-medium">Diagnóstico: </span>
                  {visita.diagnostico}
                </p>
              ) : null}
              {visita.observacion ? (
                <p className="mt-1 text-sm text-primary-dark/70">
                  {visita.observacion}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      </AsyncState>
    </Modal>
  );
}
