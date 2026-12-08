import { Button, Chip } from '@heroui/react';
import { Pencil, UserRoundPlus } from 'lucide-react';

import { AsyncState } from '@/components/dashboard/AsyncState';
import {
  estiloEstadoTurno,
  etiquetaEstadoTurno,
  formatearFechaCorta,
  formatearHora,
  puedeDarseDeBaja,
  rangoHorario,
} from '@/lib/turnos';
import type { TurnoListado } from '@/types/turno';

type Props = {
  /** Dias ISO del rango, en orden. */
  dias: string[];
  turnos: TurnoListado[];
  nombresMedicos: Record<string, string>;
  nombresEspecialidades: Record<string, string>;
  numerosConsultorios: Record<string, string>;
  seleccionados: Set<string>;
  onToggle: (idTurno: string) => void;
  onToggleDia: (idsDia: string[]) => void;
  onEditarConsultorio: (turno: TurnoListado) => void;
  /** Habilita la acción de brindar un turno libre a un paciente por DNI. */
  puedeAsignar?: boolean;
  onAsignarPaciente?: (turno: TurnoListado) => void;
  /** El cambio de consultorio es gestión, no una acción de recepción. */
  puedeEditarConsultorio?: boolean;
  /** La agenda del médico solo consulta: no muestra checkboxes de gestión. */
  puedeSeleccionar?: boolean;
  /** Muestra el paciente del estado vigente en los turnos tomados. */
  mostrarPaciente?: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
};

/** Calendario por dias con seleccion multiple de los turnos habilitados. */
export function TurnosCalendar({
  dias,
  turnos,
  nombresMedicos,
  nombresEspecialidades,
  numerosConsultorios,
  seleccionados,
  onToggle,
  onToggleDia,
  onEditarConsultorio,
  puedeAsignar = false,
  onAsignarPaciente,
  puedeEditarConsultorio = true,
  puedeSeleccionar = true,
  mostrarPaciente = true,
  isLoading,
  isError,
  onRetry,
}: Props) {
  const porDia = new Map<string, TurnoListado[]>();
  for (const dia of dias) porDia.set(dia, []);
  for (const turno of turnos) {
    porDia.get(turno.fecha)?.push(turno);
  }

  return (
    <AsyncState
      isLoading={isLoading}
      isError={isError}
      errorMessage="No se pudo cargar el calendario de turnos."
      onRetry={onRetry}
    >
      <div className="overflow-x-auto pb-2">
        <div className="flex min-w-max gap-3">
          {dias.map((dia) => {
            const delDia = porDia.get(dia) ?? [];
            const seleccionables = delDia
              .filter((turno) => puedeDarseDeBaja(turno.estado))
              .map((turno) => turno.id);
            const todosSeleccionados =
              seleccionables.length > 0 &&
              seleccionables.every((id) => seleccionados.has(id));

            return (
              <section
                key={dia}
                aria-label={formatearFechaCorta(dia)}
                className="w-64 shrink-0 rounded-xl border border-border bg-pale-grey/60 p-3"
              >
                <header className="mb-3 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-darkest-primary">
                      {formatearFechaCorta(dia)}
                    </p>
                    <p className="text-xs text-primary-dark/60">
                      {delDia.length} turno{delDia.length === 1 ? '' : 's'}
                    </p>
                  </div>
                  {puedeSeleccionar && seleccionables.length > 0 ? (
                    <label className="flex items-center gap-1 text-xs text-primary-dark/70">
                      <input
                        type="checkbox"
                        className="size-3.5 accent-primary-dark"
                        checked={todosSeleccionados}
                        onChange={() => onToggleDia(seleccionables)}
                        aria-label={`Seleccionar los turnos de ${formatearFechaCorta(dia)}`}
                      />
                      Todo
                    </label>
                  ) : null}
                </header>

                {delDia.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-primary-dark/50">
                    Sin turnos
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {delDia.map((turno) => {
                      const seleccionable = puedeDarseDeBaja(turno.estado);
                      const seleccionado = seleccionados.has(turno.id);
                      const medico =
                        nombresMedicos[turno.idPersona] ?? 'Profesional';

                      return (
                        <li
                          key={turno.id}
                          className={`rounded-lg border bg-pure-white p-2.5 transition-colors ${
                            seleccionado
                              ? 'border-primary-dark/40 ring-1 ring-primary-dark/20'
                              : 'border-border'
                          }`}
                        >
                          <div className="flex items-start gap-2">
                            {puedeSeleccionar && seleccionable ? (
                              <input
                                type="checkbox"
                                className="mt-1 size-4 shrink-0 accent-primary-dark"
                                checked={seleccionado}
                                onChange={() => onToggle(turno.id)}
                                aria-label={`Seleccionar turno de las ${formatearHora(
                                  turno.horaInicio,
                                )} de ${medico}`}
                              />
                            ) : null}

                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-semibold tabular-nums">
                                {rangoHorario(turno.horaInicio, turno.horaFin)}
                              </p>
                              <p className="truncate text-sm text-primary-dark">
                                {medico}
                              </p>
                              <p className="truncate text-xs text-primary-dark/60">
                                {nombresEspecialidades[turno.idEspecialidad] ??
                                  'Especialidad'}
                              </p>

                              {mostrarPaciente && turno.idPaciente ? (
                                <div className="mt-2 rounded-md bg-pale-grey/80 px-2 py-1.5 text-xs text-primary-dark">
                                  <p className="truncate font-medium">
                                    Paciente: {turno.pacienteApellido},{' '}
                                    {turno.pacienteNombre}
                                  </p>
                                  {turno.pacienteNumeroDocumento ? (
                                    <p className="text-primary-dark/60">
                                      DNI {turno.pacienteNumeroDocumento}
                                    </p>
                                  ) : null}
                                </div>
                              ) : null}

                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <Chip
                                  size="sm"
                                  className={estiloEstadoTurno(turno.estado)}
                                >
                                  {etiquetaEstadoTurno(turno.estado)}
                                </Chip>
                                <span className="text-xs text-primary-dark/70">
                                  {turno.idConsultorio
                                    ? `Consultorio ${
                                        numerosConsultorios[
                                          turno.idConsultorio
                                        ] ?? '—'
                                      }`
                                    : 'Sin consultorio'}
                                </span>
                              </div>
                            </div>

                            {puedeAsignar &&
                            onAsignarPaciente &&
                            turno.estado === 'disponible' ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                isIconOnly
                                aria-label={`Brindar turno de las ${formatearHora(
                                  turno.horaInicio,
                                )} de ${medico} a un paciente`}
                                onPress={() => onAsignarPaciente(turno)}
                              >
                                <UserRoundPlus
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            ) : null}

                            {puedeEditarConsultorio && seleccionable ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                isIconOnly
                                aria-label={`Cambiar consultorio del turno ${rangoHorario(
                                  turno.horaInicio,
                                  turno.horaFin,
                                )}`}
                                onPress={() => onEditarConsultorio(turno)}
                              >
                                <Pencil
                                  className="size-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </AsyncState>
  );
}
