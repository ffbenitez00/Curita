import { Button, Chip } from '@heroui/react';
import { Download, FileText, Paperclip } from 'lucide-react';

import { Modal } from '@/components/ui/Modal';
import {
  estiloEstadoEstudio,
  etiquetaEstadoEstudio,
  urlVistaAdjunto,
} from '@/lib/estudios';
import { formatearFechaHora, formatearFechaISO } from '@/lib/formatos';
import type {
  AdjuntoEstudio,
  EstudioDetalle,
  EstudioListado,
} from '@/types/estudio';

type Props = {
  estudio: EstudioListado;
  detalle: EstudioDetalle | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onEditar?: () => void;
  onDescargar: (adjunto: AdjuntoEstudio) => void;
  descargandoId?: string | null;
};

function tamanoLegible(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function EstudioDetalleModal({
  estudio,
  detalle,
  isOpen,
  onOpenChange,
  isLoading,
  isError,
  onRetry,
  onEditar,
  onDescargar,
  descargandoId,
}: Props) {
  const rechazo = detalle?.historial
    .slice()
    .reverse()
    .find((item) => item.estado === 'rechazado');

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={detalle?.descripcion ?? estudio.descripcion}
      description={`${estudio.pacienteApellido}, ${estudio.pacienteNombre}`}
      isError={isError}
      errorMessage="No se pudo cargar el detalle del estudio."
      onConfirm={
        onEditar && estudio.estado === 'pendiente' ? onEditar : undefined
      }
      confirmLabel="Editar estudio"
      cancelLabel="Cerrar"
    >
      {isLoading ? (
        <p className="text-sm text-primary-dark/60">Cargando detalle…</p>
      ) : isError || !detalle ? (
        <div className="space-y-2">
          <p className="text-sm text-red-600">
            No se pudo cargar el detalle del estudio.
          </p>
          {onRetry ? (
            <Button variant="ghost" size="sm" onPress={onRetry}>
              Reintentar
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
                Estado
              </p>
              <Chip size="sm" className={estiloEstadoEstudio(detalle.estado)}>
                {etiquetaEstadoEstudio(detalle.estado)}
              </Chip>
            </div>
            <div>
              <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
                Fecha del estudio
              </p>
              <p className="text-sm">
                {detalle.fechaEstudio
                  ? formatearFechaISO(detalle.fechaEstudio)
                  : 'Sin fecha'}
              </p>
            </div>
          </div>

          {detalle.observaciones ? (
            <div>
              <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
                Datos adicionales
              </p>
              <p className="text-sm whitespace-pre-line text-primary-dark/80">
                {detalle.observaciones}
              </p>
            </div>
          ) : null}

          <div>
            <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
              Condiciones relacionadas
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {detalle.condiciones.map((condicion) => (
                <Chip key={condicion.id} size="sm" variant="soft">
                  {condicion.nombre}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
              Archivos
            </p>
            {detalle.adjuntos.length === 0 ? (
              <p className="text-sm text-primary-dark/60">Sin archivos.</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {detalle.adjuntos.map((adjunto) => (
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
                    <Button
                      variant="ghost"
                      size="sm"
                      isDisabled={descargandoId === adjunto.id}
                      onPress={() => onDescargar(adjunto)}
                    >
                      <Download className="size-4" aria-hidden="true" />
                      Descargar
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {rechazo?.observacion ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <p className="font-medium">Motivo del rechazo</p>
              <p>{rechazo.observacion}</p>
            </div>
          ) : null}

          <div className="rounded-lg border border-border bg-slate-50 p-3">
            <p className="text-sm font-medium">Historial</p>
            <ul className="mt-1 space-y-1 text-xs text-primary-dark/70">
              {detalle.historial.map((item) => (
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

          {detalle.adjuntoUrl ? (
            <a
              href={detalle.adjuntoUrl}
              target="_blank"
              rel="noreferrer"
              className="text-primary inline-flex items-center gap-1 text-sm font-medium underline-offset-2 hover:underline"
            >
              <Paperclip className="size-4" aria-hidden="true" />
              Ver enlace externo
            </a>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
