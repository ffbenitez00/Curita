import { Button, Chip, Spinner } from '@heroui/react';
import { ArrowRight, Play, Stethoscope, X } from 'lucide-react';

import { AsyncState } from '@/components/dashboard/AsyncState';
import {
  estiloEstadoTurno,
  etiquetaEstadoTurno,
  rangoHorario,
} from '@/lib/turnos';
import type { TurnoListado } from '@/types/turno';

type Props = {
  turnos: TurnoListado[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onIniciar: (turno: TurnoListado) => void;
  onContinuar: (turno: TurnoListado) => void;
  /** Permite cerrar el turno cuando el paciente no está en la sala. */
  puedeCancelar?: boolean;
  onCancelar: (turno: TurnoListado) => void;
  /** Turno que está esperando la transición a `en_atencion`. */
  turnoIniciandoId?: string | null;
};

function nombrePaciente(turno: TurnoListado): string {
  if (!turno.pacienteNombre && !turno.pacienteApellido)
    return 'Paciente sin asignar';
  return `${turno.pacienteApellido ?? ''}, ${turno.pacienteNombre ?? ''}`.trim();
}

/** Cola de atención del médico: en curso primero, luego los que esperan. */
export function SalaEsperaTable({
  turnos,
  isLoading,
  isError,
  onRetry,
  onIniciar,
  onContinuar,
  puedeCancelar = false,
  onCancelar,
  turnoIniciandoId = null,
}: Props) {
  return (
    <AsyncState
      isLoading={isLoading}
      isError={isError}
      isEmpty={turnos.length === 0}
      emptyMessage="No tenés pacientes en espera para este día."
      errorMessage="No se pudo cargar la sala de espera."
      onRetry={onRetry}
    >
      <ul className="space-y-3">
        {turnos.map((turno) => {
          const enAtencion = turno.estado === 'en_atencion';
          return (
            <li
              key={turno.id}
              className={`rounded-xl border bg-pure-white p-4 ${
                enAtencion ? 'border-primary-dark/40' : 'border-border'
              }`}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold tabular-nums">
                      {rangoHorario(turno.horaInicio, turno.horaFin)}
                    </span>
                    <Chip size="sm" className={estiloEstadoTurno(turno.estado)}>
                      {etiquetaEstadoTurno(turno.estado)}
                    </Chip>
                  </div>

                  <p className="truncate text-sm font-medium text-primary-dark">
                    {nombrePaciente(turno)}
                    {turno.pacienteNumeroDocumento
                      ? ` · DNI ${turno.pacienteNumeroDocumento}`
                      : ''}
                  </p>

                  <p className="truncate text-xs text-primary-dark/60">
                    {turno.especialidadNombre}
                    {turno.consultorioNumero
                      ? ` · Consultorio ${turno.consultorioNumero}`
                      : ' · Sin consultorio'}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {enAtencion ? (
                    <Button
                      variant="primary"
                      onPress={() => onContinuar(turno)}
                      isDisabled={turnoIniciandoId !== null}
                    >
                      <Stethoscope className="size-4" aria-hidden="true" />
                      Continuar atención
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  ) : (
                    <>
                      <Button
                        variant="primary"
                        onPress={() => onIniciar(turno)}
                        isDisabled={turnoIniciandoId !== null}
                      >
                        {turnoIniciandoId === turno.id ? (
                          <Spinner />
                        ) : (
                          <Play className="size-4" aria-hidden="true" />
                        )}
                        Iniciar atención
                      </Button>
                      {puedeCancelar ? (
                        <Button
                          variant="danger-soft"
                          onPress={() => onCancelar(turno)}
                          isDisabled={turnoIniciandoId !== null}
                        >
                          <X className="size-4" aria-hidden="true" />
                          Cancelar turno
                        </Button>
                      ) : null}
                    </>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </AsyncState>
  );
}
