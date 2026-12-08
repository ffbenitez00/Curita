import { Chip } from '@heroui/react';
import { ClipboardCheck, Eye, Paperclip } from 'lucide-react';

import { ActionMenu } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import { estiloEstadoEstudio, etiquetaEstadoEstudio } from '@/lib/estudios';
import { formatearFechaHora, formatearFechaISO } from '@/lib/formatos';
import type { SortDescriptor } from '@/lib/tabla';
import type { EstudioListado } from '@/types/estudio';

type Props = {
  estudios: EstudioListado[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onVerificar: (estudio: EstudioListado) => void;
  sortDescriptor?: SortDescriptor | null;
  onSortChange?: (descriptor: SortDescriptor | null) => void;
  className?: string;
};

function esVerificable(estudio: EstudioListado): boolean {
  return estudio.estado === 'pendiente' || estudio.estado === 'en_revision';
}

/** Listado de estudios con su estado vigente y acceso al adjunto. */
export function EstudiosTable({
  estudios,
  isLoading,
  isError,
  onRetry,
  onVerificar,
  sortDescriptor,
  onSortChange,
  className,
}: Props) {
  const columnas = [
    {
      key: 'apellido',
      header: 'Apellido',
      sortValue: (estudio: EstudioListado) => estudio.pacienteApellido,
      render: (estudio: EstudioListado) => (
        <span className="font-medium">{estudio.pacienteApellido}</span>
      ),
    },
    {
      key: 'nombre',
      header: 'Nombre',
      sortValue: (estudio: EstudioListado) => estudio.pacienteNombre,
      render: (estudio: EstudioListado) => (
        <div className="min-w-40">
          <p className="text-sm text-primary-dark/80">
            {estudio.pacienteNombre}
          </p>
          <p className="text-xs text-primary-dark/60">
            DNI {estudio.pacienteNumeroDocumento.toLocaleString('es-AR')}
          </p>
        </div>
      ),
    },
    {
      key: 'estudio',
      header: 'Estudio',
      sortValue: (estudio: EstudioListado) => estudio.descripcion,
      render: (estudio: EstudioListado) => (
        <div className="min-w-56">
          <p className="text-sm text-primary-dark">{estudio.descripcion}</p>
          <p className="text-xs text-primary-dark/60">
            Cargado: {formatearFechaHora(estudio.fechaAlta)}
          </p>
          <p className="text-xs text-primary-dark/60">
            Realizado:{' '}
            {estudio.fechaEstudio
              ? formatearFechaISO(estudio.fechaEstudio)
              : 'sin fecha'}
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
      key: 'adjunto',
      header: 'Archivos',
      sortValue: (estudio: EstudioListado) => estudio.cantidadAdjuntos,
      render: (estudio: EstudioListado) =>
        estudio.cantidadAdjuntos > 0 ? (
          <span className="inline-flex items-center gap-1 text-sm text-primary-dark/80">
            <Paperclip className="text-primary size-4" aria-hidden="true" />
            {estudio.cantidadAdjuntos}
          </span>
        ) : (
          <span className="text-sm text-primary-dark/40">—</span>
        ),
    },
  ];

  return (
    <DataTable<EstudioListado>
      className={className}
      ariaLabel="Listado de estudios"
      sorting="server"
      sortDescriptor={sortDescriptor}
      onSortChange={onSortChange}
      columns={columnas}
      items={estudios}
      rowKey={(estudio) => estudio.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={estudios.length === 0}
      emptyMessage="No hay estudios para el filtro elegido."
      errorMessage="No se pudo cargar el listado de estudios."
      onRetry={onRetry}
      actions={{
        header: 'Acciones',
        render: (estudio: EstudioListado) => {
          const verificable = esVerificable(estudio);
          return (
            <ActionMenu
              ariaLabel={`Acciones del estudio de ${estudio.pacienteApellido}, ${estudio.pacienteNombre}`}
              items={[
                {
                  id: 'verificar',
                  label: verificable ? 'Revisar' : 'Ver',
                  icon: verificable ? (
                    <ClipboardCheck className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  ),
                  onAction: () => onVerificar(estudio),
                },
              ]}
            />
          );
        },
      }}
    />
  );
}
