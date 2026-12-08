import { useMemo, useState } from 'react';
import { Chip } from '@heroui/react';
import { PackageX, Pencil, Plus } from 'lucide-react';

import { AsyncState } from '@/components/dashboard/AsyncState';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import { ExpandRowButton } from '@/components/ui/ExpandRowButton';
import { TableScrollHint } from '@/components/ui/TableScrollHint';
import { formatearFechaISO } from '@/lib/formatos';
import {
  manejarClicFila,
  ordenarFilas,
  siguienteDescriptor,
  type SortDescriptor,
} from '@/lib/tabla';
import { Table } from '@heroui/react';
import {
  ETIQUETAS_ESTADO_LOTE,
  type EstadoLote,
  type Lote,
} from '@/types/lote';

type Props = {
  lotes: Lote[];
  isLoading: boolean;
  isError: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  puedeRecibir: boolean;
  puedeDarDeBaja: boolean;
  onAgregarLote: (grupo: { idFarmaco: string; farmacoNombre: string }) => void;
  onEditarLote?: (lote: Lote) => void;
  onDarDeBaja: (lote: Lote) => void;
  onDescartar: (lote: Lote) => void;
  sortDescriptor?: SortDescriptor | null;
  onSortChange?: (descriptor: SortDescriptor | null) => void;
  className?: string;
};

type GrupoLote = {
  idFarmaco: string;
  farmacoNombre: string;
  lotes: Lote[];
  cantidad: number;
  disponible: number;
  vencimientoMasProximo: string | null;
};

function esDispensable(lote: Lote): boolean {
  return lote.estado === 'disponible' && lote.cantidadDisponible > 0;
}

function agruparPorFarmaco(lotes: Lote[]): GrupoLote[] {
  const grupos = new Map<string, GrupoLote>();
  for (const lote of lotes) {
    const actual = grupos.get(lote.idFarmaco);
    const disponible = esDispensable(lote) ? lote.cantidadDisponible : 0;
    if (actual) {
      actual.lotes.push(lote);
      actual.cantidad += lote.cantidad;
      actual.disponible += disponible;
      actual.vencimientoMasProximo = minFecha(
        actual.vencimientoMasProximo,
        lote.fechaVencimiento,
      );
    } else {
      grupos.set(lote.idFarmaco, {
        idFarmaco: lote.idFarmaco,
        farmacoNombre: lote.farmacoNombre,
        lotes: [lote],
        cantidad: lote.cantidad,
        disponible,
        vencimientoMasProximo: lote.fechaVencimiento,
      });
    }
  }
  return [...grupos.values()];
}

function minFecha(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a <= b ? a : b;
}

export function LotesTable({
  lotes,
  isLoading,
  isError,
  errorMessage,
  onRetry,
  puedeRecibir,
  puedeDarDeBaja,
  onAgregarLote,
  onEditarLote,
  onDarDeBaja,
  onDescartar,
  sortDescriptor = null,
  onSortChange,
  className,
}: Props) {
  const [expandidoId, setExpandidoId] = useState<string | null>(null);

  const gruposBase = useMemo(() => agruparPorFarmaco(lotes), [lotes]);
  const expandido =
    expandidoId && gruposBase.some((g) => g.idFarmaco === expandidoId)
      ? expandidoId
      : null;

  const gruposOrdenados = useMemo(() => {
    if (!sortDescriptor) return gruposBase;
    const { column, direction } = sortDescriptor;
    const valor = (g: GrupoLote) => {
      switch (column) {
        case 'farmaco':
          return g.farmacoNombre;
        case 'cantidad':
          return g.cantidad;
        case 'disponible':
          return g.disponible;
        case 'vencimiento':
          return g.vencimientoMasProximo;
        case 'estado':
          // Agrupado: el estado se ve por lote, no tiene orden de grupo claro.
          return g.farmacoNombre;
        default:
          return g.farmacoNombre;
      }
    };
    const ordenados = ordenarFilas(
      gruposBase,
      { column, direction },
      valor,
      (g) => g.idFarmaco,
    );
    // Dentro del grupo, ordenar lotes por vencimiento cuando corresponde.
    if (column === 'vencimiento') {
      return ordenados.map((g) => ({
        ...g,
        lotes: ordenarFilas(
          g.lotes,
          { column, direction },
          (l) => l.fechaVencimiento,
          (l) => l.id,
        ),
      }));
    }
    return ordenados;
  }, [gruposBase, sortDescriptor]);

  function manejarOrden(siguiente: {
    column: string | number;
    direction: 'ascending' | 'descending';
  }) {
    onSortChange?.(
      siguienteDescriptor(sortDescriptor, String(siguiente.column)),
    );
  }

  const columnas: { key: string; header: string; ordenable: boolean }[] = [
    { key: 'farmaco', header: 'Fármaco', ordenable: true },
    { key: 'cantidad', header: 'Cantidad', ordenable: true },
    { key: 'disponible', header: 'Disponible', ordenable: true },
    { key: 'vencimiento', header: 'Vencimiento', ordenable: true },
    { key: 'estado', header: 'Estado', ordenable: false },
  ];

  return (
    <AsyncState
      isLoading={isLoading}
      isError={isError}
      isEmpty={gruposBase.length === 0 && !isLoading && !isError}
      emptyMessage="No hay lotes para este hospital."
      errorMessage={errorMessage ?? 'No se pudo cargar el stock de lotes.'}
      onRetry={onRetry}
    >
      <TableScrollHint>
        <Table className={className}>
          <Table.ScrollContainer>
            <Table.Content
              aria-label="Stock de lotes"
              sortDescriptor={sortDescriptor ?? undefined}
              onSortChange={manejarOrden}
              className="min-w-max"
            >
              <Table.Header>
                <Table.Column id="expandir" className="w-10" />
                <Table.Column id="acciones">Acciones</Table.Column>
                {columnas.map((col, index) => (
                  <Table.Column
                    key={col.key}
                    id={col.key}
                    isRowHeader={index === 0}
                    allowsSorting={col.ordenable}
                  >
                    {col.ordenable
                      ? ({ sortDirection }) => (
                          <Table.SortableColumnHeader
                            sortDirection={sortDirection}
                          >
                            {col.header}
                          </Table.SortableColumnHeader>
                        )
                      : col.header}
                  </Table.Column>
                ))}
              </Table.Header>
              <Table.Body>
                {gruposOrdenados.flatMap((grupo) => {
                  const abierto = expandido === grupo.idFarmaco;
                  const filas = [
                    <Table.Row
                      key={grupo.idFarmaco}
                      id={grupo.idFarmaco}
                      className="cursor-pointer hover:bg-primary-lighter/60"
                    >
                      <Table.Cell
                        onClick={(evento) =>
                          manejarClicFila(evento, () =>
                            setExpandidoId(abierto ? null : grupo.idFarmaco),
                          )
                        }
                      >
                        <ExpandRowButton
                          abierto={abierto}
                          etiqueta={`lotes de ${grupo.farmacoNombre}`}
                          onToggle={() =>
                            setExpandidoId(abierto ? null : grupo.idFarmaco)
                          }
                        />
                      </Table.Cell>
                      <Table.Cell
                        onClick={(evento) =>
                          manejarClicFila(evento, () =>
                            setExpandidoId(abierto ? null : grupo.idFarmaco),
                          )
                        }
                      >
                        <ActionMenu
                          ariaLabel={`Acciones de ${grupo.farmacoNombre}`}
                          items={
                            puedeRecibir
                              ? [
                                  {
                                    id: 'agregar',
                                    label: 'Agregar lote',
                                    icon: <Plus className="size-4" />,
                                    onAction: () =>
                                      onAgregarLote({
                                        idFarmaco: grupo.idFarmaco,
                                        farmacoNombre: grupo.farmacoNombre,
                                      }),
                                  },
                                ]
                              : []
                          }
                        />
                      </Table.Cell>
                      <Table.Cell
                        onClick={(evento) =>
                          manejarClicFila(evento, () =>
                            setExpandidoId(abierto ? null : grupo.idFarmaco),
                          )
                        }
                      >
                        <div className="min-w-40">
                          <p className="font-medium">{grupo.farmacoNombre}</p>
                          <p className="text-xs text-primary-dark/60">
                            {grupo.lotes.length}{' '}
                            {grupo.lotes.length === 1 ? 'lote' : 'lotes'}
                          </p>
                        </div>
                      </Table.Cell>
                      <Table.Cell
                        onClick={(evento) =>
                          manejarClicFila(evento, () =>
                            setExpandidoId(abierto ? null : grupo.idFarmaco),
                          )
                        }
                      >
                        <p className="text-sm">{grupo.cantidad}</p>
                      </Table.Cell>
                      <Table.Cell
                        onClick={(evento) =>
                          manejarClicFila(evento, () =>
                            setExpandidoId(abierto ? null : grupo.idFarmaco),
                          )
                        }
                      >
                        <p className="text-sm font-medium">
                          {grupo.disponible}
                        </p>
                      </Table.Cell>
                      <Table.Cell
                        onClick={(evento) =>
                          manejarClicFila(evento, () =>
                            setExpandidoId(abierto ? null : grupo.idFarmaco),
                          )
                        }
                      >
                        <p className="text-sm text-primary-dark/60">
                          {abierto
                            ? '—'
                            : grupo.vencimientoMasProximo
                              ? formatearFechaISO(grupo.vencimientoMasProximo)
                              : '—'}
                        </p>
                      </Table.Cell>
                      <Table.Cell
                        onClick={(evento) =>
                          manejarClicFila(evento, () =>
                            setExpandidoId(abierto ? null : grupo.idFarmaco),
                          )
                        }
                      >
                        <p className="text-sm text-primary-dark/60">
                          {abierto
                            ? '—'
                            : `${grupo.lotes.length} lote${grupo.lotes.length === 1 ? '' : 's'}`}
                        </p>
                      </Table.Cell>
                    </Table.Row>,
                  ];

                  if (abierto) {
                    for (const lote of grupo.lotes) {
                      filas.push(
                        <Table.Row
                          key={lote.id}
                          id={lote.id}
                          className="bg-pale-grey/40"
                        >
                          <Table.Cell />
                          <Table.Cell>
                            <ActionMenu
                              ariaLabel={`Acciones del lote ${lote.codigoLote}`}
                              items={accionesLote(
                                lote,
                                puedeRecibir,
                                puedeDarDeBaja,
                                onEditarLote,
                                onDarDeBaja,
                                onDescartar,
                              )}
                            />
                          </Table.Cell>
                          <Table.Cell>
                            <div className="min-w-40 pl-9">
                              <p className="text-[11px] font-medium tracking-wide text-primary-dark/45 uppercase">
                                Código de lote
                              </p>
                              <p className="font-mono text-xs text-primary-dark/75">
                                {lote.codigoLote}
                              </p>
                            </div>
                          </Table.Cell>
                          <Table.Cell>
                            <p className="text-xs text-primary-dark/75">
                              {lote.cantidad}
                            </p>
                          </Table.Cell>
                          <Table.Cell>
                            <p className="text-xs font-medium text-primary-dark/80">
                              {lote.cantidadDisponible}
                            </p>
                          </Table.Cell>
                          <Table.Cell>
                            <p className="text-xs text-primary-dark/75">
                              {formatearFecha(lote)}
                            </p>
                          </Table.Cell>
                          <Table.Cell>{estadoChip(lote)}</Table.Cell>
                        </Table.Row>,
                      );
                    }
                  }
                  return filas;
                })}
              </Table.Body>
            </Table.Content>
          </Table.ScrollContainer>
        </Table>
      </TableScrollHint>
    </AsyncState>
  );
}

function formatearFecha(lote: Lote): string {
  return lote.fechaVencimiento ? formatearFechaISO(lote.fechaVencimiento) : '—';
}

function estadoChip(lote: Lote) {
  return lote.estado ? (
    <Chip size="sm" variant="soft" color={colorDe(lote.estado)}>
      {ETIQUETAS_ESTADO_LOTE[lote.estado]}
    </Chip>
  ) : (
    <p className="text-sm text-primary-dark/60">—</p>
  );
}

/** Devuelve las acciones válidas según el estado vigente del lote. */
function accionesLote(
  lote: Lote,
  puedeEditar: boolean,
  puedeDarDeBaja: boolean,
  onEditar: ((lote: Lote) => void) | undefined,
  onDarDeBaja: (lote: Lote) => void,
  onDescartar: (lote: Lote) => void,
): ActionMenuItem[] {
  const acciones: ActionMenuItem[] = [];

  if (puedeEditar && onEditar) {
    acciones.push({
      id: 'editar',
      label: 'Editar',
      icon: <Pencil className="size-4" />,
      onAction: () => onEditar(lote),
    });
  }

  if (lote.estado === 'disponible' && puedeDarDeBaja) {
    acciones.push({
      id: 'baja',
      label: 'Dar de baja',
      icon: <PackageX className="size-4" />,
      variant: 'danger',
      onAction: () => onDarDeBaja(lote),
    });
  }

  if (
    (lote.estado === 'vencido' || lote.estado === 'defectuoso') &&
    puedeDarDeBaja
  ) {
    acciones.push({
      id: 'descartar',
      label: 'Descartar',
      icon: <PackageX className="size-4" />,
      variant: 'danger',
      onAction: () => onDescartar(lote),
    });
  }

  return acciones;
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
