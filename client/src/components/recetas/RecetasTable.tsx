import { Button, Chip } from '@heroui/react';
import { Printer } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import { formatearFechaHora } from '@/lib/formatos';
import {
  ETIQUETAS_ESTADO_RECETA,
  type EstadoReceta,
  type RecetaListado,
} from '@/types/receta';

type Props = {
  recetas: RecetaListado[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Acción de la fila: abrir la vista imprimible de la receta. */
  onImprimir: (receta: RecetaListado) => void;
  className?: string;
};

/** Tabla de recetas: paciente, fármaco, fecha de emisión y estado vigente. */
export function RecetasTable({
  recetas,
  isLoading,
  isError,
  onRetry,
  onImprimir,
  className,
}: Props) {
  return (
    <DataTable<RecetaListado>
      className={className}
      ariaLabel="Recetas del hospital"
      columns={[
        {
          key: 'paciente',
          header: 'Paciente',
          render: (receta) => (
            <div className="min-w-40">
              <p className="font-medium">
                {receta.pacienteApellido}, {receta.pacienteNombre}
              </p>
            </div>
          ),
        },
        {
          key: 'farmaco',
          header: 'Fármaco',
          render: (receta) => (
            <p className="text-sm font-medium">{receta.farmacoNombre}</p>
          ),
        },
        {
          key: 'pendientes',
          header: 'Pendientes',
          render: (receta) => (
            <p className="text-sm tabular-nums">
              {receta.unidadesPendientes === null
                ? '—'
                : receta.unidadesPendientes}
            </p>
          ),
        },
        {
          key: 'fecha',
          header: 'Fecha',
          render: (receta) => (
            <p className="text-sm">{formatearFechaHora(receta.fechaAlta)}</p>
          ),
        },
        {
          key: 'estado',
          header: 'Estado',
          render: (receta) =>
            receta.estado ? (
              <Chip size="sm" variant="soft" color={colorDe(receta.estado)}>
                {ETIQUETAS_ESTADO_RECETA[receta.estado]}
              </Chip>
            ) : (
              <p className="text-sm text-primary-dark/60">—</p>
            ),
        },
      ]}
      items={recetas}
      rowKey={(receta) => receta.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={recetas.length === 0}
      emptyMessage="No hay recetas para este hospital."
      errorMessage="No se pudieron cargar las recetas."
      onRetry={onRetry}
      actions={{
        header: 'Acciones',
        render: (receta: RecetaListado) => (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => onImprimir(receta)}
            aria-label={`Imprimir receta de ${receta.pacienteNombre} ${receta.pacienteApellido}`}
          >
            <Printer className="size-4" aria-hidden="true" />
            Imprimir
          </Button>
        ),
      }}
    />
  );
}

function colorDe(estado: EstadoReceta) {
  switch (estado) {
    case 'disponible':
      return 'success' as const;
    case 'consumida':
      return 'default' as const;
    case 'vencida':
      return 'warning' as const;
  }
}
