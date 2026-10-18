import { Button, Chip } from '@heroui/react';
import { Pencil, Trash2 } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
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
      render: (condicion: Condicion) => (
        <p className="text-sm text-primary-dark/80">
          {condicion.descripcion ?? '—'}
        </p>
      ),
    },
    {
      key: 'contraindicados',
      header: 'Fármacos contraindicados',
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
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onPress={() => onEditar(condicion)}
                    aria-label={`Editar la condición ${condicion.nombre}`}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                    Editar
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onPress={() => onDarDeBaja(condicion)}
                    aria-label={`Dar de baja la condición ${condicion.nombre}`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Dar de baja
                  </Button>
                </div>
              ),
            },
          }
        : {})}
    />
  );
}
