import { Button, Chip } from '@heroui/react';
import { PackageX, Truck } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import { formatearFechaISO } from '@/lib/formatos';
import {
  ETIQUETAS_ESTADO_LOTE,
  type EstadoLote,
  type Lote,
} from '@/types/lote';

type Props = {
  lotes: Lote[];
  /** Mapa idFarmaco → nombre comercial, acumulado por la página. */
  nombresFarmacos: ReadonlyMap<string, string>;
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  puedeDespachar: boolean;
  puedeDarDeBaja: boolean;
  onDespachar: (lote: Lote) => void;
  onDarDeBaja: (lote: Lote) => void;
  onDescartar: (lote: Lote) => void;
  className?: string;
};

function nombreFarmaco(
  nombres: ReadonlyMap<string, string>,
  id: string,
): string {
  return nombres.get(id) ?? id.slice(0, 8);
}

export function LotesTable({
  lotes,
  nombresFarmacos,
  isLoading,
  isError,
  onRetry,
  puedeDespachar,
  puedeDarDeBaja,
  onDespachar,
  onDarDeBaja,
  onDescartar,
  className,
}: Props) {
  const columnas = [
    {
      key: 'farmaco',
      header: 'Fármaco',
      render: (lote: Lote) => (
        <div className="min-w-40">
          <p className="font-medium">
            {nombreFarmaco(nombresFarmacos, lote.idFarmaco)}
          </p>
          <p className="text-xs text-primary-dark/60">{lote.idFarmaco}</p>
        </div>
      ),
    },
    {
      key: 'cantidad',
      header: 'Cantidad',
      render: (lote: Lote) => <p className="text-sm">{lote.cantidad}</p>,
    },
    {
      key: 'disponible',
      header: 'Disponible',
      render: (lote: Lote) => (
        <p className="text-sm font-medium">{lote.cantidadDisponible}</p>
      ),
    },
    {
      key: 'vencimiento',
      header: 'Vencimiento',
      render: (lote: Lote) => (
        <p className="text-sm">
          {lote.fechaVencimiento
            ? formatearFechaISO(lote.fechaVencimiento)
            : '—'}
        </p>
      ),
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (lote: Lote) =>
        lote.estado ? (
          <Chip size="sm" variant="soft" color={colorDe(lote.estado)}>
            {ETIQUETAS_ESTADO_LOTE[lote.estado]}
          </Chip>
        ) : (
          <p className="text-sm text-primary-dark/60">—</p>
        ),
    },
  ];

  return (
    <DataTable<Lote>
      className={className}
      ariaLabel="Stock de lotes"
      columns={columnas}
      items={lotes}
      rowKey={(lote) => lote.id}
      isLoading={isLoading}
      isError={isError}
      isEmpty={lotes.length === 0}
      emptyMessage="No hay lotes para este hospital."
      errorMessage="No se pudo cargar el stock de lotes."
      onRetry={onRetry}
      actions={{
        header: 'Acciones',
        render: (lote: Lote) => (
          <AccionesLote
            lote={lote}
            puedeDespachar={puedeDespachar}
            puedeDarDeBaja={puedeDarDeBaja}
            onDespachar={onDespachar}
            onDarDeBaja={onDarDeBaja}
            onDescartar={onDescartar}
          />
        ),
      }}
    />
  );
}

/** Devuelve las acciones válidas según el estado vigente del lote. */
function AccionesLote({
  lote,
  puedeDespachar,
  puedeDarDeBaja,
  onDespachar,
  onDarDeBaja,
  onDescartar,
}: {
  lote: Lote;
  puedeDespachar: boolean;
  puedeDarDeBaja: boolean;
  onDespachar: (lote: Lote) => void;
  onDarDeBaja: (lote: Lote) => void;
  onDescartar: (lote: Lote) => void;
}) {
  if (lote.estado === 'disponible') {
    return (
      <div className="flex gap-1">
        {puedeDespachar ? (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => onDespachar(lote)}
            aria-label={`Despachar lote de ${lote.idFarmaco}`}
          >
            <Truck className="size-4" aria-hidden="true" />
            Despachar
          </Button>
        ) : null}
        {puedeDarDeBaja ? (
          <Button
            variant="ghost"
            size="sm"
            onPress={() => onDarDeBaja(lote)}
            aria-label={`Dar de baja el lote ${lote.id}`}
          >
            <PackageX className="size-4" aria-hidden="true" />
            Dar de baja
          </Button>
        ) : null}
      </div>
    );
  }

  if (lote.estado === 'vencido' || lote.estado === 'defectuoso') {
    return puedeDarDeBaja ? (
      <Button
        variant="ghost"
        size="sm"
        onPress={() => onDescartar(lote)}
        aria-label={`Descartar el lote ${lote.id}`}
      >
        <PackageX className="size-4" aria-hidden="true" />
        Descartar
      </Button>
    ) : null;
  }

  return null;
}

function colorDe(estado: EstadoLote) {
  switch (estado) {
    case 'disponible':
      return 'success' as const;
    case 'consumido':
      return 'default' as const;
    case 'vencido':
      return 'warning' as const;
    case 'defectuoso':
      return 'warning' as const;
    case 'descartado':
      return 'danger' as const;
  }
}
