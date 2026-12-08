import { Chip } from '@heroui/react';
import type { ReactNode } from 'react';

import { Modal } from '@/components/ui/Modal';
import { formatearFechaHora } from '@/lib/formatos';
import type { EventoAuditoria } from '@/types/auditoria';

type Props = {
  evento: EventoAuditoria | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

function Dato({
  etiqueta,
  children,
}: {
  etiqueta: string;
  children: ReactNode;
}) {
  return (
    <div>
      <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
        {etiqueta}
      </p>
      <div className="text-sm break-words text-primary-dark/80">{children}</div>
    </div>
  );
}

export function AuditoriaDetalleModal({ evento, isOpen, onOpenChange }: Props) {
  const usuario = [evento?.usuarioApellido, evento?.usuarioNombre]
    .filter(Boolean)
    .join(', ');

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Detalle del evento"
      description={evento ? formatearFechaHora(evento.fechaAlta) : undefined}
      cancelLabel="Cerrar"
    >
      {evento ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Dato etiqueta="Usuario">
              {usuario || 'Sistema / sin usuario'}
              {evento.rol ? (
                <span className="text-primary-dark/60"> · {evento.rol}</span>
              ) : null}
            </Dato>
            <Dato etiqueta="Hospital">{evento.hospitalNombre ?? 'Global'}</Dato>
            <Dato etiqueta="Módulo">{evento.modulo}</Dato>
            <Dato etiqueta="Acción">
              <Chip size="sm" variant="soft">
                {evento.accion.replaceAll('_', ' ')}
              </Chip>
            </Dato>
            <Dato etiqueta="Entidad">
              {evento.entidad ?? '—'}
              {evento.idEntidad ? (
                <span className="block font-mono text-xs break-all text-primary-dark/50">
                  {evento.idEntidad}
                </span>
              ) : null}
            </Dato>
            <Dato etiqueta="IP">{evento.ip ?? 'No registrada'}</Dato>
          </div>

          <Dato etiqueta="Descripción">{evento.descripcion}</Dato>

          <div>
            <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
              Datos del evento
            </p>
            <pre className="mt-1 max-h-64 overflow-auto rounded-lg border border-border bg-slate-50 p-3 text-xs text-primary-dark/80">
              {evento.datos
                ? JSON.stringify(evento.datos, null, 2)
                : 'Sin datos adicionales.'}
            </pre>
          </div>

          <Dato etiqueta="User agent">
            <span className="text-xs break-all">
              {evento.userAgent ?? 'No registrado'}
            </span>
          </Dato>
        </div>
      ) : null}
    </Modal>
  );
}
