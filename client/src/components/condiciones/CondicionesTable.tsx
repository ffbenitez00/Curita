import { Chip } from '@heroui/react';
import { Pencil, Trash2 } from 'lucide-react';

import { ActionMenu } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import { formatearFechaHora } from '@/lib/formatos';
import type { Condicion } from '@/types/condicion';

type Props = {
  condiciones: Condicion[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Sin `condiciones.gestionar` la tabla queda en solo lectura. */
  puedeGestionar: boolean;
  onEditar: (condicion: Condicion) => void;
  onDarDeBaja: (condicion: Condicion) => void;
  className?: string;
};

export function CondicionesTable({
  condiciones,
  isLoading,
  isError,
  onRetry,
  puedeGestionar,
  onEditar,
  onDarDeBaja,
  className,
}: Props) {
  const columnas = [
    {
      key: 'nombre',
      header: 'Condición',
      sortValue: (condicion: Condicion) => condicion.nombre,
      render: (condicion: Condicion) => (
        <div className="min-w-40">
          <p className="font-medium">{condicion.nombre}</p>
          <p className="text-xs text-primary-dark/60">
            {condicion.tipo ?? 'Sin tipo'}
          </p>
        </div>
      ),
    },
    {
      key: 'descripcion',
      header: 'Descripción',
      sortValue: (condicion: Condicion) => condicion.descripcion,
      render: (condicion: Condicion) => (
        <p className="text-sm text-primary-dark/80">
          {condicion.descripcion ?? '—'}
        </p>
      ),
    },
    {
      key: 'contraindicados',
      header: 'Fármacos contraindicados',
      sortValue: (condicion: Condicion) => condicion.contraindicadoEn.length,
      render: (condicion: Condicion) => (
        <div className="flex flex-wrap items-center gap-1">
          <Chip size="sm" className="bg-primary-dark/5 text-primary-dark">
            {condicion.contraindicadoEn.length}
          </Chip>
          {condicion.contraindicadoEn.slice(0, 2).map((farmaco) => (
            <Chip key={farmaco.id} size="sm" variant="soft">
              {farmaco.nombreComercial}
            </Chip>
          ))}
          {condicion.contraindicadoEn.length > 2 ? (
            <span className="text-xs text-primary-dark/50">
              +{condicion.contraindicadoEn.length - 2}
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'modificacion',
      header: 'Última modificación',
      sortValue: (condicion: Condicion) => condicion.ultimaModificacion.fecha,
      render: (condicion: Condicion) => {
        const ultima = condicion.ultimaModificacion;
        const usuario = [ultima.usuarioApellido, ultima.usuarioNombre]
          .filter(Boolean)
          .join(', ');
        return (
          <div className="min-w-44 text-xs text-primary-dark/70">
            <p className="font-medium text-primary-dark/90">
              {usuario || 'Sin usuario registrado'}
            </p>
            <p>{ultima.hospitalNombre ?? 'Sin hospital (global)'}</p>
            <p>{formatearFechaHora(ultima.fecha)}</p>
          </div>
        );
      },
    },
  ];

  return (
    <DataTable<Condicion>
      className={className}
      ariaLabel="Catálogo de condiciones"
      columns={columnas}
      items={condiciones}
      rowKey={(condicion) => condicion.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={condiciones.length === 0}
      emptyMessage="No hay condiciones cargadas."
      errorMessage="No se pudo cargar el catálogo de condiciones."
      onRetry={onRetry}
      {...(puedeGestionar
        ? {
            actions: {
              header: 'Acciones',
              render: (condicion: Condicion) => (
                <ActionMenu
                  ariaLabel={`Acciones de ${condicion.nombre}`}
                  items={[
                    {
                      id: 'editar',
                      label: 'Editar',
                      icon: <Pencil className="size-4" />,
                      onAction: () => onEditar(condicion),
                    },
                    {
                      id: 'baja',
                      label: 'Dar de baja',
                      icon: <Trash2 className="size-4" />,
                      variant: 'danger',
                      onAction: () => onDarDeBaja(condicion),
                    },
                  ]}
                />
              ),
            },
          }
        : {})}
    />
  );
}
