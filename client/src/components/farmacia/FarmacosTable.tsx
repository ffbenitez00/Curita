import { Pencil, Stethoscope, Trash2 } from 'lucide-react';

import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import { DataTable } from '@/components/ui/DataTable';
import type { SortDescriptor } from '@/lib/tabla';
import type { FarmacoListado } from '@/types/farmaco';

type Props = {
  farmacos: FarmacoListado[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onVerFicha: (farmaco: FarmacoListado) => void;
  /** Vista SUPER_ADMIN global: habilita editar y dar de baja. */
  puedeAdministrar?: boolean;
  onEditar?: (farmaco: FarmacoListado) => void;
  onDarDeBaja?: (farmaco: FarmacoListado) => void;
  sortDescriptor?: SortDescriptor | null;
  onSortChange?: (descriptor: SortDescriptor | null) => void;
  className?: string;
};

export function FarmacosTable({
  farmacos,
  isLoading,
  isError,
  onRetry,
  onVerFicha,
  puedeAdministrar = false,
  onEditar,
  onDarDeBaja,
  sortDescriptor,
  onSortChange,
  className,
}: Props) {
  const columnas = [
    {
      key: 'nombreComercial',
      header: 'Nombre comercial',
      sortValue: (farmaco: FarmacoListado) => farmaco.nombreComercial,
      render: (farmaco: FarmacoListado) => (
        <div className="min-w-48">
          <p className="font-medium">{farmaco.nombreComercial}</p>
          {farmaco.laboratorio ? (
            <p className="text-xs text-primary-dark/60">
              {farmaco.laboratorio}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'gtin',
      header: 'GTIN',
      render: (farmaco: FarmacoListado) => (
        <p className="font-mono text-sm">{farmaco.gtin}</p>
      ),
    },
    {
      key: 'presentacion',
      header: 'Presentación',
      sortValue: (farmaco: FarmacoListado) => farmaco.presentacion,
      render: (farmaco: FarmacoListado) => (
        <p className="text-sm">{farmaco.presentacion ?? '—'}</p>
      ),
    },
    {
      key: 'contenido',
      header: 'Contenido',
      sortValue: (farmaco: FarmacoListado) => farmaco.cantidad,
      render: (farmaco: FarmacoListado) => (
        <p className="text-sm">
          {farmaco.cantidad !== null && farmaco.cantidad !== undefined
            ? `${farmaco.cantidad}${farmaco.unidad ? ` ${farmaco.unidad}` : ''}`
            : '—'}
        </p>
      ),
    },
  ];

  return (
    <DataTable<FarmacoListado>
      className={className}
      ariaLabel="Catálogo de fármacos"
      sorting="server"
      sortDescriptor={sortDescriptor}
      onSortChange={onSortChange}
      columns={columnas}
      items={farmacos}
      rowKey={(farmaco) => farmaco.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={farmacos.length === 0}
      emptyMessage="No hay fármacos que coincidan con la búsqueda."
      errorMessage="No se pudo cargar el catálogo de fármacos."
      onRetry={onRetry}
      actions={{
        header: 'Acciones',
        render: (farmaco: FarmacoListado) => {
          const acciones: ActionMenuItem[] = [
            {
              id: 'ficha',
              label: 'Ver ficha',
              icon: <Stethoscope className="size-4" />,
              onAction: () => onVerFicha(farmaco),
            },
          ];
          if (puedeAdministrar && onEditar) {
            acciones.push({
              id: 'editar',
              label: 'Editar',
              icon: <Pencil className="size-4" />,
              onAction: () => onEditar(farmaco),
            });
          }
          if (puedeAdministrar && onDarDeBaja) {
            acciones.push({
              id: 'baja',
              label: 'Dar de baja',
              icon: <Trash2 className="size-4" />,
              variant: 'danger',
              onAction: () => onDarDeBaja(farmaco),
            });
          }
          return (
            <ActionMenu
              items={acciones}
              ariaLabel={`Acciones de ${farmaco.nombreComercial}`}
            />
          );
        },
      }}
    />
  );
}
