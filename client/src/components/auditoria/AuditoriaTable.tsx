import { Chip } from '@heroui/react';
import { Eye } from 'lucide-react';

import { ActionMenu } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import { formatearFechaHora } from '@/lib/formatos';
import type { SortDescriptor } from '@/lib/tabla';
import type { EventoAuditoria } from '@/types/auditoria';

type Props = {
  eventos: EventoAuditoria[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onVer: (evento: EventoAuditoria) => void;
  sortDescriptor?: SortDescriptor | null;
  onSortChange?: (descriptor: SortDescriptor | null) => void;
};

const ESTILO_ACCION: Record<string, string> = {
  crear: 'bg-emerald-50 text-emerald-700',
  actualizar: 'bg-sky-50 text-sky-700',
  eliminar: 'bg-red-50 text-red-700',
  dar_de_baja: 'bg-amber-50 text-amber-800',
  cambiar_estado: 'bg-violet-50 text-violet-700',
  descargar_adjunto: 'bg-slate-100 text-slate-700',
};

export function AuditoriaTable({
  eventos,
  isLoading,
  isError,
  onRetry,
  onVer,
  sortDescriptor,
  onSortChange,
}: Props) {
  const columnas = [
    {
      key: 'fecha',
      header: 'Fecha',
      render: (evento: EventoAuditoria) => (
        <span className="text-sm whitespace-nowrap">
          {formatearFechaHora(evento.fechaAlta)}
        </span>
      ),
    },
    {
      key: 'usuario',
      header: 'Usuario',
      render: (evento: EventoAuditoria) => {
        const nombre = [evento.usuarioApellido, evento.usuarioNombre]
          .filter(Boolean)
          .join(', ');
        return (
          <div className="min-w-40">
            <p className="text-sm font-medium">
              {nombre || 'Sistema / sin usuario'}
            </p>
            <p className="text-xs text-primary-dark/60">
              {evento.rol ?? 'Sin rol'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'hospital',
      header: 'Hospital',
      render: (evento: EventoAuditoria) => (
        <p className="min-w-36 text-sm text-primary-dark/80">
          {evento.hospitalNombre ?? 'Global'}
        </p>
      ),
    },
    {
      key: 'accion',
      header: 'Acción',
      render: (evento: EventoAuditoria) => (
        <div className="min-w-36">
          <Chip
            size="sm"
            className={
              ESTILO_ACCION[evento.accion] ??
              'bg-primary-dark/5 text-primary-dark'
            }
          >
            {evento.accion.replaceAll('_', ' ')}
          </Chip>
          <p className="mt-1 text-xs text-primary-dark/60">{evento.modulo}</p>
        </div>
      ),
    },
    {
      key: 'entidad',
      header: 'Entidad',
      render: (evento: EventoAuditoria) => (
        <div className="min-w-36">
          <p className="text-sm text-primary-dark/80">
            {evento.entidad ?? '—'}
          </p>
          <p className="font-mono text-xs break-all text-primary-dark/50">
            {evento.idEntidad ?? 'Sin id'}
          </p>
        </div>
      ),
    },
    {
      key: 'descripcion',
      header: 'Descripción',
      render: (evento: EventoAuditoria) => (
        <p className="min-w-56 text-sm text-primary-dark/80">
          {evento.descripcion}
        </p>
      ),
    },
  ];

  return (
    <DataTable<EventoAuditoria>
      ariaLabel="Bitácora de auditoría"
      sorting="server"
      sortDescriptor={sortDescriptor}
      onSortChange={onSortChange}
      columns={columnas}
      items={eventos}
      rowKey={(evento) => evento.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={eventos.length === 0}
      emptyMessage="No hay eventos para los filtros elegidos."
      errorMessage="No se pudo cargar la bitácora de auditoría."
      onRetry={onRetry}
      actions={{
        header: 'Acciones',
        render: (evento: EventoAuditoria) => (
          <ActionMenu
            ariaLabel={`Acciones del evento ${evento.descripcion}`}
            items={[
              {
                id: 'ver',
                label: 'Ver detalle',
                icon: <Eye className="size-4" />,
                onAction: () => onVer(evento),
              },
            ]}
          />
        ),
      }}
    />
  );
}
