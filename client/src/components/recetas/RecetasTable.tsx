import { Chip, Table } from '@heroui/react';
import { Building2, Pencil, Printer, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { AsyncState } from '@/components/dashboard/AsyncState';
import { ActionMenu, type ActionMenuItem } from '@/components/ui/ActionMenu';
import { ExpandRowButton } from '@/components/ui/ExpandRowButton';
import { TableScrollHint } from '@/components/ui/TableScrollHint';
import { formatearFechaHora, formatearFechaISO } from '@/lib/formatos';
import { textoCambioReceta } from '@/lib/recetas';
import {
  manejarClicFila,
  ordenarFilas,
  siguienteDescriptor,
  type SortDescriptor,
} from '@/lib/tabla';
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
  /** Edita una receta propia sin retiros (solo si `puedeEditar`). */
  onEditar?: (receta: RecetaListado) => void;
  /** Da de baja una receta propia disponible (solo si `puedeDarDeBaja`). */
  onDarDeBaja?: (receta: RecetaListado) => void;
  /**
   * `staff` agrupa por paciente; `paciente` agrupa por fármaco en tabla.
   */
  modo?: 'staff' | 'paciente';
  /** Muestra el hospital emisor en cada fila (vista del médico, cross-hospital). */
  mostrarHospital?: boolean;
  /** Texto cuando no hay filas; por defecto depende del portal. */
  emptyMessage?: string;
  sortDescriptor?: SortDescriptor | null;
  onSortChange?: (descriptor: SortDescriptor | null) => void;
  className?: string;
};

type GrupoPaciente = {
  idPaciente: string;
  nombre: string;
  apellido: string;
  recetas: RecetaListado[];
};

type GrupoFarmaco = {
  idFarmaco: string;
  farmacoNombre: string;
  recetas: RecetaListado[];
  pendientes: number | null;
  proximoVencimiento: string | null;
  ultimaFecha: string;
};

/** Tabla de recetas. Staff: agrupada por persona; paciente: agrupada por fármaco. */
export function RecetasTable({
  recetas,
  isLoading,
  isError,
  onRetry,
  onImprimir,
  onEditar,
  onDarDeBaja,
  modo = 'staff',
  mostrarHospital = false,
  emptyMessage,
  sortDescriptor = null,
  onSortChange,
  className,
}: Props) {
  const esPortalPaciente = modo === 'paciente';
  const [pacienteAbierto, setPacienteAbierto] = useState<string | null>(null);
  const [farmacoAbierto, setFarmacoAbierto] = useState<string | null>(null);

  const gruposPaciente = useMemo(() => agruparPorPaciente(recetas), [recetas]);
  const abiertoPaciente =
    pacienteAbierto &&
    gruposPaciente.some((g) => g.idPaciente === pacienteAbierto)
      ? pacienteAbierto
      : null;

  const gruposFarmaco = useMemo(
    () => agruparPorFarmaco(recetas, sortDescriptor),
    [recetas, sortDescriptor],
  );
  const abiertoFarmaco =
    farmacoAbierto && gruposFarmaco.some((g) => g.idFarmaco === farmacoAbierto)
      ? farmacoAbierto
      : null;

  return (
    <AsyncState
      isLoading={isLoading}
      isError={isError}
      isEmpty={recetas.length === 0 && !isLoading && !isError}
      emptyMessage={
        emptyMessage ??
        (esPortalPaciente
          ? 'No tenés recetas registradas.'
          : 'No hay recetas para este hospital.')
      }
      errorMessage="No se pudieron cargar las recetas."
      onRetry={onRetry}
    >
      <div className={className}>
        {esPortalPaciente ? (
          <TablaRecetasPaciente
            grupos={gruposFarmaco}
            abiertoId={abiertoFarmaco}
            onToggle={(id) =>
              setFarmacoAbierto(abiertoFarmaco === id ? null : id)
            }
            onImprimir={onImprimir}
            sortDescriptor={sortDescriptor}
            onSortChange={onSortChange}
          />
        ) : (
          <TablaRecetasStaff
            grupos={gruposPaciente}
            abiertoId={abiertoPaciente}
            onToggle={(id) =>
              setPacienteAbierto(abiertoPaciente === id ? null : id)
            }
            onImprimir={onImprimir}
            onEditar={onEditar}
            onDarDeBaja={onDarDeBaja}
            mostrarHospital={mostrarHospital}
          />
        )}
      </div>
    </AsyncState>
  );
}

function agruparPorPaciente(recetas: RecetaListado[]): GrupoPaciente[] {
  const mapa = new Map<string, GrupoPaciente>();
  for (const receta of recetas) {
    const actual = mapa.get(receta.idPaciente);
    if (actual) {
      actual.recetas.push(receta);
    } else {
      mapa.set(receta.idPaciente, {
        idPaciente: receta.idPaciente,
        nombre: receta.pacienteNombre,
        apellido: receta.pacienteApellido,
        recetas: [receta],
      });
    }
  }
  return [...mapa.values()].sort((a, b) =>
    `${a.apellido} ${a.nombre}`.localeCompare(
      `${b.apellido} ${b.nombre}`,
      'es',
    ),
  );
}

function minFecha(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a <= b ? a : b;
}

function agruparPorFarmaco(
  recetas: RecetaListado[],
  sortDescriptor: SortDescriptor | null,
): GrupoFarmaco[] {
  const mapa = new Map<string, GrupoFarmaco>();
  for (const receta of recetas) {
    const actual = mapa.get(receta.idFarmaco);
    const pendientes = receta.unidadesPendientes;
    if (actual) {
      actual.recetas.push(receta);
      if (pendientes !== null) {
        actual.pendientes = (actual.pendientes ?? 0) + pendientes;
      }
      actual.proximoVencimiento = minFecha(
        actual.proximoVencimiento,
        receta.fechaVencimiento,
      );
      if (receta.fechaAlta > actual.ultimaFecha)
        actual.ultimaFecha = receta.fechaAlta;
    } else {
      mapa.set(receta.idFarmaco, {
        idFarmaco: receta.idFarmaco,
        farmacoNombre: receta.farmacoNombre,
        recetas: [receta],
        pendientes,
        proximoVencimiento: receta.fechaVencimiento,
        ultimaFecha: receta.fechaAlta,
      });
    }
  }

  const grupos = [...mapa.values()];
  if (!sortDescriptor) {
    return grupos.sort((a, b) =>
      a.farmacoNombre.localeCompare(b.farmacoNombre, 'es'),
    );
  }

  const valor = (g: GrupoFarmaco) => {
    switch (sortDescriptor.column) {
      case 'farmaco':
        return g.farmacoNombre;
      case 'pendientes':
        return g.pendientes ?? -1;
      case 'fecha':
        return g.ultimaFecha;
      case 'estado':
        return g.farmacoNombre;
      default:
        return g.farmacoNombre;
    }
  };

  const ordenados = ordenarFilas(
    grupos,
    sortDescriptor,
    valor,
    (g) => g.idFarmaco,
  );
  if (sortDescriptor.column === 'fecha') {
    return ordenados.map((g) => ({
      ...g,
      recetas: ordenarFilas(
        g.recetas,
        sortDescriptor,
        (r) => r.fechaAlta,
        (r) => r.id,
      ),
    }));
  }
  return ordenados;
}

function TablaRecetasPaciente({
  grupos,
  abiertoId,
  onToggle,
  onImprimir,
  sortDescriptor,
  onSortChange,
}: {
  grupos: GrupoFarmaco[];
  abiertoId: string | null;
  onToggle: (id: string) => void;
  onImprimir: (receta: RecetaListado) => void;
  sortDescriptor: SortDescriptor | null;
  onSortChange?: (descriptor: SortDescriptor | null) => void;
}) {
  function manejarOrden(siguiente: {
    column: string | number;
    direction: 'ascending' | 'descending';
  }) {
    onSortChange?.(
      siguienteDescriptor(sortDescriptor, String(siguiente.column)),
    );
  }

  const columnas = [
    { key: 'farmaco', header: 'Fármaco', ordenable: true },
    { key: 'pendientes', header: 'Pendientes', ordenable: true },
    { key: 'fecha', header: 'Última emisión', ordenable: true },
    { key: 'estado', header: 'Recetas', ordenable: false },
  ] as const;

  return (
    <TableScrollHint>
      <Table>
        <Table.ScrollContainer>
          <Table.Content
            aria-label="Mis recetas"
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
              {grupos.flatMap((grupo) => {
                const abierto = abiertoId === grupo.idFarmaco;
                const filas = [
                  <Table.Row
                    key={grupo.idFarmaco}
                    id={grupo.idFarmaco}
                    className="cursor-pointer hover:bg-primary-lighter/60"
                  >
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () => onToggle(grupo.idFarmaco))
                      }
                    >
                      <ExpandRowButton
                        abierto={abierto}
                        etiqueta={`recetas de ${grupo.farmacoNombre}`}
                        onToggle={() => onToggle(grupo.idFarmaco)}
                      />
                    </Table.Cell>
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () => onToggle(grupo.idFarmaco))
                      }
                    />
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () => onToggle(grupo.idFarmaco))
                      }
                    >
                      <div className="min-w-44">
                        <p className="font-medium">{grupo.farmacoNombre}</p>
                        <p className="text-xs text-primary-dark/60">
                          {grupo.recetas.length}{' '}
                          {grupo.recetas.length === 1 ? 'receta' : 'recetas'}
                        </p>
                      </div>
                    </Table.Cell>
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () => onToggle(grupo.idFarmaco))
                      }
                    >
                      <p className="text-sm font-medium">
                        {grupo.pendientes === null ? '—' : grupo.pendientes}
                      </p>
                    </Table.Cell>
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () => onToggle(grupo.idFarmaco))
                      }
                    >
                      <div className="text-sm text-primary-dark/70">
                        <p className="text-xs text-primary-dark/50">
                          Última emisión
                        </p>
                        {formatearFechaHora(grupo.ultimaFecha)}
                      </div>
                    </Table.Cell>
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () => onToggle(grupo.idFarmaco))
                      }
                    >
                      <p className="text-sm text-primary-dark/60">
                        {grupo.recetas.length} receta
                        {grupo.recetas.length === 1 ? '' : 's'}
                      </p>
                    </Table.Cell>
                  </Table.Row>,
                ];

                if (abierto) {
                  for (const receta of grupo.recetas) {
                    filas.push(
                      <Table.Row
                        key={receta.id}
                        id={receta.id}
                        className="bg-pale-grey/40"
                      >
                        <Table.Cell />
                        <Table.Cell>
                          <ActionMenu
                            ariaLabel={`Acciones de la receta de ${receta.farmacoNombre}`}
                            items={[
                              {
                                id: 'imprimir',
                                label: 'Imprimir',
                                icon: <Printer className="size-4" />,
                                onAction: () => onImprimir(receta),
                              },
                            ]}
                          />
                        </Table.Cell>
                        <Table.Cell>
                          <div className="min-w-44 space-y-1 pl-9">
                            <p className="text-xs text-primary-dark/75">
                              <span className="text-primary-dark/50">
                                Emitida en:{' '}
                              </span>
                              {receta.hospitalNombre}
                            </p>
                            <p className="text-xs text-primary-dark/75">
                              <span className="text-primary-dark/50">
                                Emitida:{' '}
                              </span>
                              {formatearFechaHora(receta.fechaAlta)}
                            </p>
                            <p className="text-xs text-primary-dark/55">
                              <span className="text-primary-dark/50">
                                Último cambio:{' '}
                              </span>
                              {textoCambioReceta(receta.ultimoCambioEstado)}
                            </p>
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          <p className="text-xs text-primary-dark/75">
                            {receta.unidadesPendientes === null
                              ? '—'
                              : receta.unidadesPendientes}
                          </p>
                        </Table.Cell>
                        <Table.Cell>
                          <div className="text-xs text-primary-dark/75">
                            <p>{formatearFechaHora(receta.fechaAlta)}</p>
                            {receta.fechaVencimiento ? (
                              <p className="text-primary-dark/55">
                                Vence{' '}
                                {formatearFechaISO(receta.fechaVencimiento)}
                              </p>
                            ) : null}
                          </div>
                        </Table.Cell>
                        <Table.Cell>
                          {receta.estado ? (
                            <Chip
                              size="sm"
                              variant="soft"
                              color={colorDe(receta.estado)}
                            >
                              {ETIQUETAS_ESTADO_RECETA[receta.estado]}
                            </Chip>
                          ) : (
                            <p className="text-xs text-primary-dark/60">—</p>
                          )}
                        </Table.Cell>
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
  );
}

function TablaRecetasStaff({
  grupos,
  abiertoId,
  onToggle,
  onImprimir,
  onEditar,
  onDarDeBaja,
  mostrarHospital,
}: {
  grupos: GrupoPaciente[];
  abiertoId: string | null;
  onToggle: (id: string) => void;
  onImprimir: (receta: RecetaListado) => void;
  onEditar?: (receta: RecetaListado) => void;
  onDarDeBaja?: (receta: RecetaListado) => void;
  mostrarHospital: boolean;
}) {
  return (
    <TableScrollHint>
      <Table>
        <Table.ScrollContainer>
          <Table.Content
            aria-label="Recetas por paciente"
            className="min-w-max"
          >
            <Table.Header>
              <Table.Column id="expandir" className="w-10" />
              <Table.Column id="acciones">Acciones</Table.Column>
              <Table.Column id="paciente" isRowHeader>
                Paciente
              </Table.Column>
              <Table.Column id="cantidad">Recetas</Table.Column>
            </Table.Header>
            <Table.Body>
              {grupos.flatMap((grupo) => {
                const abierto = abiertoId === grupo.idPaciente;
                const filas = [
                  <Table.Row
                    key={grupo.idPaciente}
                    id={grupo.idPaciente}
                    className="cursor-pointer hover:bg-primary-lighter/60"
                  >
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () =>
                          onToggle(grupo.idPaciente),
                        )
                      }
                    >
                      <ExpandRowButton
                        abierto={abierto}
                        etiqueta={`recetas de ${grupo.apellido}, ${grupo.nombre}`}
                        onToggle={() => onToggle(grupo.idPaciente)}
                      />
                    </Table.Cell>
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () =>
                          onToggle(grupo.idPaciente),
                        )
                      }
                    />
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () =>
                          onToggle(grupo.idPaciente),
                        )
                      }
                    >
                      <span className="font-medium">
                        {grupo.apellido}, {grupo.nombre}
                      </span>
                    </Table.Cell>
                    <Table.Cell
                      onClick={(evento) =>
                        manejarClicFila(evento, () =>
                          onToggle(grupo.idPaciente),
                        )
                      }
                    >
                      <span className="text-sm text-primary-dark/70">
                        {grupo.recetas.length}{' '}
                        {grupo.recetas.length === 1 ? 'receta' : 'recetas'}
                      </span>
                    </Table.Cell>
                  </Table.Row>,
                ];

                if (abierto) {
                  for (const receta of grupo.recetas) {
                    filas.push(
                      <Table.Row
                        key={receta.id}
                        id={receta.id}
                        className="bg-pale-grey/40"
                      >
                        <Table.Cell />
                        <Table.Cell>
                          <ActionMenu
                            ariaLabel={`Acciones de la receta de ${receta.farmacoNombre}`}
                            items={accionesRecetaStaff(
                              receta,
                              onImprimir,
                              onEditar,
                              onDarDeBaja,
                            )}
                          />
                        </Table.Cell>
                        <Table.Cell>
                          <div className="min-w-56 space-y-1 pl-9">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium">
                                {receta.farmacoNombre}
                              </p>
                              {receta.estado ? (
                                <Chip
                                  size="sm"
                                  variant="soft"
                                  color={colorDe(receta.estado)}
                                >
                                  {ETIQUETAS_ESTADO_RECETA[receta.estado]}
                                </Chip>
                              ) : null}
                            </div>
                            <p className="text-xs text-primary-dark/75">
                              <span className="text-primary-dark/50">
                                Emitida:{' '}
                              </span>
                              {formatearFechaHora(receta.fechaAlta)}
                              <span className="text-primary-dark/50">
                                {' '}
                                · Pendientes:{' '}
                              </span>
                              {receta.unidadesPendientes === null
                                ? '—'
                                : receta.unidadesPendientes}
                            </p>
                            {receta.fechaVencimiento ? (
                              <p className="text-xs text-primary-dark/55">
                                <span className="text-primary-dark/50">
                                  Vence:{' '}
                                </span>
                                {formatearFechaISO(receta.fechaVencimiento)}
                              </p>
                            ) : null}
                            <p className="text-xs text-primary-dark/55">
                              <span className="text-primary-dark/50">
                                Último cambio:{' '}
                              </span>
                              {textoCambioReceta(receta.ultimoCambioEstado)}
                            </p>
                            {mostrarHospital ? (
                              <Chip
                                size="sm"
                                variant="soft"
                                className="max-w-full break-words"
                                aria-label={`Emitida en ${receta.hospitalNombre}`}
                              >
                                <Building2
                                  className="size-3"
                                  aria-hidden="true"
                                />
                                Emitida en {receta.hospitalNombre}
                              </Chip>
                            ) : null}
                          </div>
                        </Table.Cell>
                        <Table.Cell />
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
  );
}

function accionesRecetaStaff(
  receta: RecetaListado,
  onImprimir: (receta: RecetaListado) => void,
  onEditar: ((receta: RecetaListado) => void) | undefined,
  onDarDeBaja: ((receta: RecetaListado) => void) | undefined,
): ActionMenuItem[] {
  const acciones: ActionMenuItem[] = [
    {
      id: 'imprimir',
      label: 'Imprimir',
      icon: <Printer className="size-4" />,
      onAction: () => onImprimir(receta),
    },
  ];

  if (onEditar && receta.puedeEditar) {
    acciones.push({
      id: 'editar',
      label: 'Editar',
      icon: <Pencil className="size-4" />,
      onAction: () => onEditar(receta),
    });
  }
  if (onDarDeBaja && receta.puedeDarDeBaja) {
    acciones.push({
      id: 'baja',
      label: 'Dar de baja',
      icon: <Trash2 className="size-4" />,
      variant: 'danger',
      onAction: () => onDarDeBaja(receta),
    });
  }

  return acciones;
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
