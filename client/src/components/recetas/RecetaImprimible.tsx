import { Button, Chip, Spinner } from '@heroui/react';
import { ArrowLeft, Printer } from 'lucide-react';
import type { ReactNode } from 'react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import { formatearCuit } from '@/lib/cuit';
import { formatearFechaHora, formatearFechaISO } from '@/lib/formatos';
import {
  ETIQUETAS_ESTADO_RECETA,
  type EstadoReceta,
  type RecetaDetalle,
} from '@/types/receta';

type Props = {
  detalle: RecetaDetalle | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Volver al listado sin imprimir. */
  onVolver: () => void;
};

/**
 * Vista imprimible de una receta: encabezado con logo institucional y datos
 * del hospital, paciente, médico prescriptor, fármaco con sus indicaciones y
 * estado. `@media print` deja solo la hoja (nav y header se ocultan desde el
 * layout con `print:hidden`).
 */
export function RecetaImprimible({
  detalle,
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
          Volver a recetas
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
          <Spinner aria-label="Cargando receta..." />
          <p className="text-sm text-primary-dark/60">Cargando receta...</p>
        </div>
      ) : isError || !detalle ? (
        <div className="rounded-lg border border-border bg-pure-white p-12 text-center">
          <p className="text-sm text-primary-dark/60">
            No se pudo cargar la receta.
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
        <HojaReceta detalle={detalle} />
      )}
    </div>
  );
}

/** La hoja que va a la impresora (y a pantalla en la story). */
function HojaReceta({ detalle }: { detalle: RecetaDetalle }) {
  const { hospital, paciente, medico, farmaco } = detalle;
  const domicilio = [hospital.direccion, hospital.ciudad, hospital.provincia]
    .filter(Boolean)
    .join(', ');

  return (
    <article className="space-y-6 rounded-xl border border-border bg-pure-white p-6 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-start gap-3">
          <HospitalLogo
            idHospital={hospital.id}
            nombre={hospital.nombre}
            size="lg"
            fallback="iniciales"
            className="print:size-16"
          />
          <div>
            <h2 className="text-xl font-semibold">{hospital.nombre}</h2>
            {domicilio ? (
              <p className="text-sm text-primary-dark/60">{domicilio}</p>
            ) : null}
            <p className="text-sm text-primary-dark/60">
              CUIT {formatearCuit(hospital.cuit)}
              {hospital.telefono ? ` · ${hospital.telefono}` : ''}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold tracking-wide uppercase">
            Receta
          </p>
          {detalle.estado ? (
            <Chip
              size="sm"
              variant="soft"
              color={colorDe(detalle.estado)}
              className="mt-1"
            >
              {ETIQUETAS_ESTADO_RECETA[detalle.estado]}
            </Chip>
          ) : null}
          <p className="mt-1 text-xs text-primary-dark/60">
            Emitida el {formatearFechaHora(detalle.fechaAlta)}
          </p>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        <Seccion titulo="Paciente">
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
        </Seccion>

        <Seccion titulo="Médico">
          <p className="font-medium">
            {medico.apellido}, {medico.nombre}
          </p>
          <p className="text-sm text-primary-dark/60">
            Matrícula {medico.numeroMatricula}
          </p>
        </Seccion>
      </div>

      <Seccion titulo="Medicación">
        <p className="text-lg font-medium">{farmaco.nombreComercial}</p>
        {farmaco.descripcion ? (
          <p className="text-sm text-primary-dark/60">{farmaco.descripcion}</p>
        ) : null}
        {presentacionDe(farmaco) ? (
          <p className="text-sm text-primary-dark/60">
            {presentacionDe(farmaco)}
          </p>
        ) : null}
        {detalle.dosis ? (
          <p className="mt-2 text-sm">
            <span className="font-medium">Dosis:</span> {detalle.dosis}
          </p>
        ) : null}
        {detalle.unidades != null ? (
          <p className="mt-1 text-sm">
            <span className="font-medium">Unidades:</span> {detalle.unidades}
          </p>
        ) : null}
        {detalle.descripcion ? (
          <p className="mt-1 text-sm">
            <span className="font-medium">Indicaciones:</span>{' '}
            {detalle.descripcion}
          </p>
        ) : null}
      </Seccion>

      <footer className="flex flex-wrap justify-between gap-2 border-t border-border pt-4 text-xs text-primary-dark/60">
        <p>Receta N.º {detalle.id.slice(0, 8)}</p>
        <p>Válida hasta {formatearFechaISO(detalle.fechaVencimiento)}</p>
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

function presentacionDe(farmaco: RecetaDetalle['farmaco']): string | null {
  if (farmaco.presentacion) {
    return `Presentación: ${farmaco.presentacion}`;
  }
  if (farmaco.cantidad != null && farmaco.unidad) {
    return `Presentación: ${farmaco.cantidad} ${farmaco.unidad}`;
  }
  return null;
}

function colorDe(estado: EstadoReceta) {
  switch (estado) {
    case 'disponible':
      return 'success' as const;
    case 'consumida':
      return 'default' as const;
    case 'vencida':
      return 'warning' as const;
  }
}
