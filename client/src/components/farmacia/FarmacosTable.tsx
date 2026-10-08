import { Button } from '@heroui/react';
import { Stethoscope } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import type { FarmacoListado } from '@/types/farmaco';

type Props = {
  farmacos: FarmacoListado[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  onVerFicha: (farmaco: FarmacoListado) => void;
  className?: string;
};

export function FarmacosTable({
  farmacos,
  isLoading,
  isError,
  onRetry,
  onVerFicha,
  className,
}: Props) {
  const columnas = [
    {
      key: 'nombreComercial',
      header: 'Nombre comercial',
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
      key: 'presentacion',
      header: 'Presentación',
      render: (farmaco: FarmacoListado) => (
        <p className="text-sm">{farmaco.presentacion ?? '—'}</p>
      ),
    },
    {
      key: 'contenido',
      header: 'Contenido',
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
        render: (farmaco: FarmacoListado) => (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => onVerFicha(farmaco)}
            aria-label={`Ver ficha de ${farmaco.nombreComercial}`}
          >
            <Stethoscope className="size-4" aria-hidden="true" />
            Ver ficha
          </Button>
        ),
      }}
    />
  );
}
