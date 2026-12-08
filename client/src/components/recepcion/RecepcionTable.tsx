import { Button, Chip } from '@heroui/react';
import { Check, History, Printer, UserPlus } from 'lucide-react';

import { AsyncState } from '@/components/dashboard/AsyncState';
import {
  esRecepcionable,
  estiloEstadoTurno,
  etiquetaEstadoTurno,
  formatearHora,
  rangoHorario,
} from '@/lib/turnos';
import type { TurnoListado } from '@/types/turno';

type Props = {
  turnos: TurnoListado[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Instante de referencia para evaluar la tolerancia de recepcion. */
  ahora: Date;
  puedeRecepcionar: boolean;
  puedeAsignar: boolean;
  onRecepcionar: (turno: TurnoListado) => void;
  onAsignar: (turno: TurnoListado) => void;
  onVerComprobante: (turno: TurnoListado) => void;
  onVerHistorial: (turno: TurnoListado) => void;
};

function nombrePaciente(turno: TurnoListado): string {
  if (!turno.pacienteNombre && !turno.pacienteApellido) return 'Turno libre';
  return `${turno.pacienteApellido ?? ''}, ${turno.pacienteNombre ?? ''}`.trim();
}

/** Lista operativa de turnos del día con las acciones de recepción. */
export function RecepcionTable({
  turnos,
  isLoading,
  isError,
  onRetry,
  ahora,
  puedeRecepcionar,
  puedeAsignar,
  onRecepcionar,
  onAsignar,
  onVerComprobante,
  onVerHistorial,
}: Props) {
  return (
    <AsyncState
      isLoading={isLoading}
      isError={isError}
      isEmpty={turnos.length === 0}
      emptyMessage="No hay turnos para la fecha y el filtro elegidos."
      errorMessage="No se pudo cargar la agenda de recepción."
      onRetry={onRetry}
    >
      <ul className="space-y-2">
        {turnos.map((turno) => {
          const tienePaciente = Boolean(turno.idPaciente);
          const recepcionable = esRecepcionable(
            turno.fecha,
            turno.horaInicio,
            turno.minutosTolerancia,
            ahora,
          );

          return (
            <li
              key={turno.id}
              className="flex flex-col gap-3 rounded-xl border border-border bg-pure-white p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold tabular-nums">
                    {rangoHorario(turno.horaInicio, turno.horaFin)}
                  </span>
                  <Chip size="sm" className={estiloEstadoTurno(turno.estado)}>
                    {etiquetaEstadoTurno(turno.estado)}
                  </Chip>
                </div>

                <p className="truncate text-sm text-primary-dark">
                  <span className="font-medium">{nombrePaciente(turno)}</span>
                  {turno.pacienteNumeroDocumento
                    ? ` · DNI ${turno.pacienteNumeroDocumento}`
                    : ''}
                </p>

                <p className="truncate text-xs text-primary-dark/60">
                  {turno.medicoApellido}, {turno.medicoNombre} ·{' '}
                  {turno.especialidadNombre} ·{' '}
                  {turno.consultorioNumero
                    ? `Consultorio ${turno.consultorioNumero}`
                    : 'Sin consultorio'}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {turno.estado === 'disponible' && puedeAsignar ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onPress={() => onAsignar(turno)}
                  >
                    <UserPlus className="size-4" aria-hidden="true" />
                    Asignar
                  </Button>
                ) : null}

                {turno.estado === 'solicitado' && puedeRecepcionar ? (
                  <Button
                    size="sm"
                    variant="primary"
                    isDisabled={!recepcionable}
                    onPress={() => onRecepcionar(turno)}
                  >
                    <Check className="size-4" aria-hidden="true" />
                    Recepcionar
                  </Button>
                ) : null}

                {turno.estado === 'solicitado' &&
                puedeRecepcionar &&
                !recepcionable ? (
                  <span className="text-xs text-amber-700">
                    Fuera de tolerancia (hasta {formatearHora(turno.horaInicio)}{' '}
                    + {turno.minutosTolerancia} min)
                  </span>
                ) : null}

                {turno.estado === 'solicitado' &&
                puedeRecepcionar &&
                !turno.idConsultorio ? (
                  <span className="text-xs text-amber-700">
                    Sin consultorio: elegilo para recepcionar.
                  </span>
                ) : null}

                {tienePaciente ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    isIconOnly
                    aria-label="Ver historial de visitas"
                    onPress={() => onVerHistorial(turno)}
                  >
                    <History className="size-4" aria-hidden="true" />
                  </Button>
                ) : null}

                {tienePaciente ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    isIconOnly
                    aria-label="Ver comprobante del turno"
                    onPress={() => onVerComprobante(turno)}
                  >
                    <Printer className="size-4" aria-hidden="true" />
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </AsyncState>
  );
}
