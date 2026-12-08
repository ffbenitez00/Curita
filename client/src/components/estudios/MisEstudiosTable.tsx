import { Chip } from '@heroui/react';
import { Eye, Pencil, RotateCcw, Trash2 } from 'lucide-react';

import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import { estiloEstadoEstudio, etiquetaEstadoEstudio } from '@/lib/estudios';
import { formatearFechaISO } from '@/lib/formatos';
import type { EstudioListado } from '@/types/estudio';

type Props = {
  estudios: EstudioListado[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onVer: (estudio: EstudioListado) => void;
  onEditar: (estudio: EstudioListado) => void;
  onEliminar: (estudio: EstudioListado) => void;
  onReintentar: (estudio: EstudioListado) => void;
};

export function MisEstudiosTable({
  estudios,
  isLoading,
  isError,
  onRetry,
  onVer,
  onEditar,
  onEliminar,
  onReintentar,
}: Props) {
  const columnas = [
    {
      key: 'estudio',
      header: 'Estudio',
      sortValue: (estudio: EstudioListado) => estudio.descripcion,
      render: (estudio: EstudioListado) => (
        <div className="min-w-56">
          <p className="font-medium">{estudio.descripcion}</p>
          <p className="text-xs text-primary-dark/60">
            {estudio.fechaEstudio
              ? `Fecha del estudio: ${formatearFechaISO(estudio.fechaEstudio)}`
              : 'Sin fecha de realización'}
          </p>
        </div>
      ),
    },
    {
      key: 'estado',
      header: 'Estado',
      sortValue: (estudio: EstudioListado) => estudio.estado,
      render: (estudio: EstudioListado) => (
        <Chip size="sm" className={estiloEstadoEstudio(estudio.estado)}>
          {etiquetaEstadoEstudio(estudio.estado)}
        </Chip>
      ),
    },
    {
      key: 'archivos',
      header: 'Archivos',
      sortValue: (estudio: EstudioListado) => estudio.cantidadAdjuntos,
      render: (estudio: EstudioListado) => (
        <span className="text-sm text-primary-dark/70">
          {estudio.cantidadAdjuntos}
        </span>
      ),
    },
  ];

  return (
    <DataTable<EstudioListado>
      ariaLabel="Mis estudios"
      columns={columnas}
      items={estudios}
      rowKey={(estudio) => estudio.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={estudios.length === 0}
      emptyMessage="Todavía no subiste estudios."
      errorMessage="No se pudieron cargar tus estudios."
      onRetry={onRetry}
      actions={{
        header: 'Acciones',
        render: (estudio: EstudioListado) => {
          const acciones: ActionMenuItem[] = [
            {
              id: 'ver',
              label: 'Ver',
              icon: <Eye className="size-4" />,
              onAction: () => onVer(estudio),
            },
          ];
          if (estudio.estado === 'pendiente') {
            acciones.push(
              {
                id: 'editar',
                label: 'Editar',
                icon: <Pencil className="size-4" />,
                onAction: () => onEditar(estudio),
              },
              {
                id: 'eliminar',
                label: 'Eliminar',
                icon: <Trash2 className="size-4" />,
                variant: 'danger',
                onAction: () => onEliminar(estudio),
              },
            );
          }
          if (estudio.estado === 'rechazado') {
            acciones.push({
              id: 'reintentar',
              label: 'Reintentar',
              icon: <RotateCcw className="size-4" />,
              onAction: () => onReintentar(estudio),
            });
          }
          return (
            <ActionMenu
              items={acciones}
              ariaLabel={`Acciones del estudio ${estudio.descripcion}`}
            />
          );
        },
      }}
    />
  );
}
