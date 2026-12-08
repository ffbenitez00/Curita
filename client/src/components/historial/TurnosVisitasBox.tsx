import { CalendarDays } from 'lucide-react';

import { HistorialBox } from '@/components/historial/HistorialBox';
import { METADATOS_SECCIONES } from '@/components/historial/secciones';
import { formatearFechaHora } from '@/lib/formatos';
import {
  etiquetaEstadoTurno,
  estiloEstadoTurno,
  formatearFechaLarga,
  rangoHorario,
} from '@/lib/turnos';
import type { TurnoHistorial } from '@/types/historial';

type Props = {
  turnos: TurnoHistorial[];
};

function ChipEstado({ estado }: { estado: TurnoHistorial['estado'] }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${estiloEstadoTurno(
        estado,
      )}`}
    >
      {etiquetaEstadoTurno(estado)}
    </span>
  );
}

export function TurnosVisitasBox({ turnos }: Props) {
  const meta = METADATOS_SECCIONES.turnos;

  return (
    <HistorialBox
      titulo={meta.titulo}
      descripcion={meta.descripcion}
      icono={CalendarDays}
      colapsable
      abiertoInicial={false}
    >
      {turnos.length === 0 ? (
        <p className="rounded-lg bg-pale-grey/60 p-4 text-sm text-primary-dark/60">
          Sin visitas registradas.
        </p>
      ) : (
        <div className="space-y-4">
          {turnos.map((turno) => (
            <article
              key={turno.id}
              className="break-inside-avoid rounded-lg border border-border p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">
                    {formatearFechaLarga(turno.fecha)} ·{' '}
                    {rangoHorario(turno.horaInicio, turno.horaFin)}
                  </p>
                  <p className="text-sm text-primary-dark/60">
                    {turno.hospital.nombre} · {turno.especialidadNombre}
                  </p>
                  <p className="text-sm text-primary-dark/60">
                    {turno.medico.apellido}, {turno.medico.nombre}
                    {turno.medico.numeroMatricula
                      ? ` · Matrícula ${turno.medico.numeroMatricula}`
                      : ''}
                    {turno.consultorioNumero != null
                      ? ` · Consultorio ${turno.consultorioNumero}`
                      : ''}
                  </p>
                </div>
                <ChipEstado estado={turno.estado} />
              </div>

              <div className="mt-3 border-t border-border pt-3">
                <h3 className="text-xs font-semibold tracking-wide text-primary-dark/60 uppercase">
                  Visitas
                </h3>
                {turno.visitas.length === 0 ? (
                  <p className="mt-1 text-sm text-primary-dark/60">
                    Sin visita registrada.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-3">
                    {turno.visitas.map((visita) => (
                      <li key={visita.id} className="text-sm">
                        <p className="text-xs text-primary-dark/50">
                          {formatearFechaHora(visita.fechaAlta)}
                        </p>
                        <p>
                          <span className="font-medium">Diagnóstico:</span>{' '}
                          {visita.diagnostico ?? 'Sin diagnóstico registrado.'}
                        </p>
                        {visita.observacion ? (
                          <p className="text-primary-dark/70">
                            <span className="font-medium">Observación:</span>{' '}
                            {visita.observacion}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </HistorialBox>
  );
}
