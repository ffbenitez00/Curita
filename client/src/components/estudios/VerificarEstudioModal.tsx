import { Button, Chip, TextArea } from '@heroui/react';
import { Download, FileText, Paperclip } from 'lucide-react';
import { useState } from 'react';

import { Modal } from '@/components/ui/Modal';
import {
  accionesEstudio,
  confirmacionAccionEstudio,
  estiloEstadoEstudio,
  etiquetaAccionEstudio,
  etiquetaEstadoEstudio,
  urlVistaAdjunto,
} from '@/lib/estudios';
import { formatearFechaHora, formatearFechaISO } from '@/lib/formatos';
import type {
  AdjuntoEstudio,
  CondicionPaciente,
  EstadoEstudio,
  EstudioDetalle,
  EstudioListado,
} from '@/types/estudio';

type Props = {
  estudio: EstudioListado;
  /** Detalle con archivos, condiciones e historial. Se carga al abrir. */
  detalle?: EstudioDetalle | null;
  isLoadingDetalle?: boolean;
  isErrorDetalle?: boolean;
  onRetryDetalle?: () => void;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  puedeVerificar: boolean;
  condiciones: CondicionPaciente[];
  isLoadingCondiciones: boolean;
  isSubmitting: boolean;
  errorMessage?: string;
  onDescargar?: (adjunto: AdjuntoEstudio) => void;
  descargandoId?: string | null;
  onRegistrarEstado: (
    estado: EstadoEstudio,
    observacion?: string | null,
  ) => void;
};

function tamanoLegible(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Detalle del estudio y verificacion (iniciar revision, aprobar o rechazar).
 * Es presentacional: el detalle, las condiciones y las mutaciones las resuelve
 * la pagina.
 */
export function VerificarEstudioModal({
  estudio,
  detalle,
  isLoadingDetalle = false,
  isErrorDetalle = false,
  onRetryDetalle,
  isOpen,
  onOpenChange,
  puedeVerificar,
  condiciones,
  isLoadingCondiciones,
  isSubmitting,
  errorMessage,
  onDescargar,
  descargandoId,
  onRegistrarEstado,
}: Props) {
  const [accion, setAccion] = useState<EstadoEstudio | null>(null);
  const [observacion, setObservacion] = useState('');
  const [errorObservacion, setErrorObservacion] = useState<
    string | undefined
  >();
  const acciones = puedeVerificar ? accionesEstudio(estudio.estado) : [];

  function handleOpenChange(abierto: boolean) {
    if (!abierto) {
      setAccion(null);
      setObservacion('');
      setErrorObservacion(undefined);
    }
    onOpenChange(abierto);
  }

  function elegirAccion(estado: EstadoEstudio) {
    setAccion(estado);
    setObservacion('');
    setErrorObservacion(undefined);
  }

  function confirmar() {
    if (!accion) return;
    if (accion === 'rechazado' && !observacion.trim()) {
      setErrorObservacion('Indicá el motivo del rechazo.');
      return;
    }
    onRegistrarEstado(accion, observacion.trim() || null);
  }

  const descripcion = detalle?.descripcion ?? estudio.descripcion;
  const fechaEstudio = detalle?.fechaEstudio ?? estudio.fechaEstudio;
  const observaciones = detalle?.observaciones ?? estudio.observaciones;
  const archivos = detalle?.adjuntos ?? [];
  const historial = detalle?.historial ?? [];
  const condicionesEstudio = detalle?.condiciones ?? [];

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={handleOpenChange}
      title="Verificación de estudio"
      description={`${estudio.pacienteApellido}, ${estudio.pacienteNombre}`}
      isLoading={isSubmitting}
      onConfirm={accion ? confirmar : undefined}
      confirmLabel={accion ? etiquetaAccionEstudio(accion) : undefined}
      confirmVariant={accion === 'rechazado' ? 'danger-soft' : 'primary'}
      cancelLabel={accion ? 'Volver' : 'Cerrar'}
    >
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
              Paciente
            </p>
            <p className="text-sm font-medium">
              {estudio.pacienteApellido}, {estudio.pacienteNombre}
            </p>
            <p className="text-xs text-primary-dark/60">
              DNI {estudio.pacienteNumeroDocumento.toLocaleString('es-AR')}
            </p>
          </div>
          <div>
            <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
              Fecha de carga
            </p>
            <p className="text-sm">{formatearFechaHora(estudio.fechaAlta)}</p>
            <p className="text-xs text-primary-dark/60">
              Estudio realizado:{' '}
              {fechaEstudio ? formatearFechaISO(fechaEstudio) : 'sin fecha'}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
            Descripción
          </p>
          <p className="text-sm text-primary-dark">{descripcion}</p>
        </div>

        {observaciones ? (
          <div>
            <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
              Datos adicionales
            </p>
            <p className="text-sm whitespace-pre-line text-primary-dark/80">
              {observaciones}
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs tracking-wide text-primary-dark/50 uppercase">
            Estado
          </span>
          <Chip size="sm" className={estiloEstadoEstudio(estudio.estado)}>
            {etiquetaEstadoEstudio(estudio.estado)}
          </Chip>
        </div>

        {isLoadingDetalle ? (
          <p className="text-sm text-primary-dark/60">
            Cargando archivos e historial…
          </p>
        ) : isErrorDetalle ? (
          <div className="flex items-center gap-2 text-sm text-red-600">
            <span>No se pudo cargar el detalle.</span>
            {onRetryDetalle ? (
              <Button variant="ghost" size="sm" onPress={onRetryDetalle}>
                Reintentar
              </Button>
            ) : null}
          </div>
        ) : detalle ? (
          <>
            <div>
              <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
                Condiciones declaradas
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {condicionesEstudio.length === 0 ? (
                  <span className="text-sm text-primary-dark/60">
                    Sin condiciones asociadas.
                  </span>
                ) : (
                  condicionesEstudio.map((condicion) => (
                    <Chip key={condicion.id} size="sm" variant="soft">
                      {condicion.nombre}
                    </Chip>
                  ))
                )}
              </div>
            </div>

            <div>
              <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
                Archivos ({archivos.length})
              </p>
              {archivos.length === 0 ? (
                <p className="text-sm text-primary-dark/60">
                  El estudio no tiene archivos.
                </p>
              ) : (
                <ul className="mt-1 space-y-1">
                  {archivos.map((adjunto) => (
                    <li
                      key={adjunto.id}
                      className="flex items-center justify-between gap-3 rounded-md border border-border px-2 py-1.5"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-sm">
                        <FileText
                          className="text-primary size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <a
                          href={urlVistaAdjunto(estudio.id, adjunto)}
                          target="_blank"
                          rel="noreferrer"
                          title="Abrir vista previa"
                          className="truncate text-left font-medium underline-offset-2 hover:underline"
                        >
                          {adjunto.nombreOriginal}
                        </a>
                        <span className="text-xs text-primary-dark/50">
                          {tamanoLegible(adjunto.tamano)}
                        </span>
                      </span>
                      {onDescargar ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          isDisabled={descargandoId === adjunto.id}
                          onPress={() => onDescargar(adjunto)}
                        >
                          <Download className="size-4" aria-hidden="true" />
                          Descargar
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {historial.length > 0 ? (
              <div className="rounded-lg border border-border bg-slate-50 p-3">
                <p className="text-sm font-medium">Historial de revisiones</p>
                <ul className="mt-1 space-y-1 text-xs text-primary-dark/70">
                  {historial.map((item) => (
                    <li key={item.numero}>
                      {formatearFechaHora(item.fecha)} ·{' '}
                      {etiquetaEstadoEstudio(item.estado)}
                      {item.usuarioNombre
                        ? ` · ${item.usuarioApellido ?? ''} ${item.usuarioNombre}`
                        : ''}
                      {item.observacion ? ` · ${item.observacion}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        ) : estudio.adjuntoUrl ? (
          <a
            href={estudio.adjuntoUrl}
            target="_blank"
            rel="noreferrer"
            className="text-primary inline-flex items-center gap-1 text-sm font-medium underline-offset-2 hover:underline"
          >
            <Paperclip className="size-4" aria-hidden="true" />
            Ver adjunto
          </a>
        ) : null}

        <div className="rounded-lg border border-border bg-slate-50 p-3">
          <p className="text-sm font-medium">
            Condiciones materializadas del paciente
          </p>
          {isLoadingCondiciones ? (
            <p className="text-sm text-primary-dark/60">Cargando…</p>
          ) : condiciones.length === 0 ? (
            <p className="text-sm text-primary-dark/60">
              Sin condiciones materializadas por estudios aceptados.
            </p>
          ) : (
            <ul className="mt-1 list-inside list-disc text-sm text-primary-dark/80">
              {condiciones.map((condicion) => (
                <li key={condicion.id}>{condicion.nombre}</li>
              ))}
            </ul>
          )}
        </div>

        {accion ? (
          <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <p>{confirmacionAccionEstudio(accion)}</p>
            <TextArea
              value={observacion}
              onChange={(evento) => {
                setObservacion(evento.target.value);
                setErrorObservacion(undefined);
              }}
              rows={3}
              maxLength={2000}
              placeholder={
                accion === 'rechazado'
                  ? 'Motivo del rechazo (obligatorio)'
                  : 'Observación para el historial (opcional)'
              }
              aria-label={
                accion === 'rechazado'
                  ? 'Motivo del rechazo'
                  : 'Observación del revisor'
              }
            />
            {errorObservacion ? (
              <p role="alert" className="text-sm text-red-600">
                {errorObservacion}
              </p>
            ) : null}
          </div>
        ) : null}

        {!accion && puedeVerificar && acciones.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {acciones.map((estado) => (
              <Button
                key={estado}
                variant={
                  estado === 'rechazado'
                    ? 'danger-soft'
                    : estado === 'aceptado'
                      ? 'primary'
                      : 'secondary'
                }
                onPress={() => elegirAccion(estado)}
              >
                {etiquetaAccionEstudio(estado)}
              </Button>
            ))}
          </div>
        ) : null}

        {!accion && !puedeVerificar && acciones.length > 0 ? (
          <p className="text-sm text-primary-dark/60">
            No tenés permiso para verificar este estudio.
          </p>
        ) : null}

        {errorMessage ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
