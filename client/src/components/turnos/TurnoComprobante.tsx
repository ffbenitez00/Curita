import { Button, Chip, Spinner } from '@heroui/react';
import { ArrowLeft, Printer } from 'lucide-react';
import type { ReactNode } from 'react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import {
  estiloEstadoTurno,
  etiquetaEstadoTurno,
  formatearFechaLarga,
  formatearHora,
} from '@/lib/turnos';
import type { Paciente } from '@/types/paciente';
import type { TurnoConEstado } from '@/types/turno';

type Props = {
  detalle: TurnoConEstado | undefined;
  /** Paciente del turno; `undefined` mientras llega o si el turno está libre. */
  paciente: Paciente | undefined;
  cargandoPaciente: boolean;
  hospitalLogoUrl: string | null;
  hospitalNombre: string;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Volver sin imprimir. */
  onVolver: () => void;
};

/**
 * Comprobante de turno imprimible (mismo patrón que la receta): encabezado con
 * el hospital, datos del paciente y del profesional, fecha/hora y consultorio.
 * La impresión (`window.print()`) o "Guardar como PDF" del navegador produce el
 * archivo; no hay dependencia de PDF.
 */
export function TurnoComprobante({
  detalle,
  paciente,
  cargandoPaciente,
  hospitalLogoUrl,
  hospitalNombre,
  isLoading,
  isError,
  onRetry,
  onVolver,
}: Props) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Button variant="ghost" onPress={onVolver}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver
        </Button>
        <Button
          variant="primary"
          isDisabled={!detalle}
          onPress={() => window.print()}
        >
          <Printer className="size-4" aria-hidden="true" />
          Imprimir
        </Button>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-pure-white p-12">
          <Spinner aria-label="Cargando comprobante..." />
          <p className="text-sm text-primary-dark/60">
            Cargando comprobante...
          </p>
        </div>
      ) : isError || !detalle ? (
        <div className="rounded-lg border border-border bg-pure-white p-12 text-center">
          <p className="text-sm text-primary-dark/60">
            No se pudo cargar el comprobante del turno.
          </p>
          {onRetry ? (
            <div className="mt-4">
              <Button variant="ghost" onPress={onRetry}>
                Reintentar
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <HojaComprobante
          detalle={detalle}
          paciente={paciente}
          cargandoPaciente={cargandoPaciente}
          hospitalLogoUrl={hospitalLogoUrl}
          hospitalNombre={hospitalNombre}
        />
      )}
    </div>
  );
}

function HojaComprobante({
  detalle,
  paciente,
  cargandoPaciente,
  hospitalLogoUrl,
  hospitalNombre,
}: {
  detalle: TurnoConEstado;
  paciente: Paciente | undefined;
  cargandoPaciente: boolean;
  hospitalLogoUrl: string | null;
  hospitalNombre: string;
}) {
  const { turno, estado } = detalle;
  const consultorio = turno.consultorioNumero
    ? `Consultorio ${turno.consultorioNumero}`
    : 'Sin consultorio asignado';

  return (
    <article className="space-y-6 rounded-xl border border-border bg-pure-white p-6 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-start gap-3">
          <HospitalLogo
            logoUrl={hospitalLogoUrl}
            nombre={hospitalNombre}
            size="lg"
            fallback="iniciales"
            className="print:size-16"
          />
          <div>
            <h2 className="text-xl font-semibold">{hospitalNombre}</h2>
            <p className="text-sm text-primary-dark/60">Comprobante de turno</p>
          </div>
        </div>
        <div className="text-right">
          <Chip size="sm" className={estiloEstadoTurno(estado?.estado ?? null)}>
            {etiquetaEstadoTurno(estado?.estado ?? null)}
          </Chip>
          <p className="mt-1 text-xs text-primary-dark/60">
            Turno N.º {turno.id.slice(0, 8)}
          </p>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <Seccion titulo="Paciente">
          {paciente ? (
            <>
              <p className="font-medium">
                {paciente.apellido}, {paciente.nombre}
              </p>
              <p className="text-sm text-primary-dark/60">
                DNI {paciente.numeroDocumento.toLocaleString('es-AR')}
              </p>
              {paciente.obraSocial ? (
                <p className="text-sm text-primary-dark/60">
                  Obra social: {paciente.obraSocial}
                </p>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-primary-dark/60">
              {cargandoPaciente
                ? 'Cargando paciente...'
                : 'Turno sin paciente asignado.'}
            </p>
          )}
        </Seccion>

        <Seccion titulo="Profesional">
          <p className="font-medium">
            {turno.medicoApellido}, {turno.medicoNombre}
          </p>
          <p className="text-sm text-primary-dark/60">
            {turno.especialidadNombre}
          </p>
        </Seccion>
      </div>

      <Seccion titulo="Turno">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-xs text-primary-dark/60">Fecha</p>
            <p className="font-medium">{formatearFechaLarga(turno.fecha)}</p>
          </div>
          <div>
            <p className="text-xs text-primary-dark/60">Horario</p>
            <p className="font-medium tabular-nums">
              {formatearHora(turno.horaInicio)}–{formatearHora(turno.horaFin)}
            </p>
          </div>
          <div>
            <p className="text-xs text-primary-dark/60">Consultorio</p>
            <p className="font-medium">{consultorio}</p>
          </div>
        </div>
      </Seccion>

      <footer className="border-t border-border pt-4 text-xs text-primary-dark/60">
        Presentese el día del turno con este comprobante o con su documento de
        identidad.
      </footer>
    </article>
  );
}

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-pale-grey/50 p-4 print:border-gray-300 print:bg-none">
      <h3 className="text-xs font-semibold tracking-wide text-primary-dark/60 uppercase">
        {titulo}
      </h3>
      <div className="mt-1 space-y-0.5">{children}</div>
    </section>
  );
}
