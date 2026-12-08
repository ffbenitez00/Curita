import { Button, Chip, Input, Table } from '@heroui/react';
import { Printer, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';

import { AsyncState } from '@/components/dashboard/AsyncState';
import { ActionMenu } from '@/components/ui/ActionMenu';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { TableScrollHint } from '@/components/ui/TableScrollHint';
import { useVista } from '@/context/VistaContextValue';
import { useCancelarTurnoSolicitud, useTurnos } from '@/hooks/useTurnos';
import { siguienteDescriptor, type SortDescriptor } from '@/lib/tabla';
import {
  estiloEstadoTurno,
  etiquetaEstadoTurno,
  formatearFechaCorta,
  hoyGmt3,
  opcionesEspecialidades,
  rangoHorario,
  sumarDias,
  turnoEnPasado,
} from '@/lib/turnos';
import type {
  EstadoTurno,
  ListarTurnosQuery,
  TurnoListado,
} from '@/types/turno';

const POR_PAGINA = 10;
const DIAS_FUTURO = 60;
const DIAS_PASADO = 90;
const ESTADOS_FILTRO: EstadoTurno[] = [
  'solicitado',
  'en_espera',
  'en_atencion',
  'atendido',
  'cancelado',
  'ausente',
];

/**
 * Portal del paciente: sus reservas en todos los hospitales. Un `PACIENTE`
 * global ve las de todos los hospitales activos; uno con rol acotado, sólo el
 * suyo. Las solicitudes `solicitado` se pueden cancelar y el turno vuelve a
 * quedar disponible para otro paciente.
 *
 * El listado se filtra por estado, especialidad y rango de fechas; se pagina de
 * a 10 y cada página se agrupa por día.
 */
export default function MisTurnos() {
  const navigate = useNavigate();
  const { vistaActiva } = useVista();

  const hoy = hoyGmt3();
  const desdeDefault = sumarDias(hoy, -DIAS_PASADO);
  const hastaDefault = sumarDias(hoy, DIAS_FUTURO);

  const [desde, setDesde] = useState(desdeDefault);
  const [hasta, setHasta] = useState(hastaDefault);
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoTurno | ''>('');
  const [idEspecialidad, setIdEspecialidad] = useState('');
  const [pagina, setPagina] = useState(1);
  const [ordenFecha, setOrdenFecha] = useState<SortDescriptor>({
    column: 'fecha',
    direction: 'descending',
  });
  const [turnoACancelar, setTurnoACancelar] = useState<TurnoListado | null>(
    null,
  );

  // Mientras la vista activa todavía no está resuelta se omite el hospital: el
  // server toma el de la vista y una vista global no hereda el hospital de otro
  // rol del mismo usuario.
  const hospitalId = vistaActiva?.idHospital ?? undefined;
  const rangoValido = Boolean(desde && hasta && desde <= hasta);

  // Opciones del filtro de especialidad: misma ventana de fechas, sin acotar por
  // estado para que las opciones no cambien según el estado elegido.
  const opcionesQuery = useMemo<ListarTurnosQuery>(
    () => ({
      hospitalId,
      fechaDesde: desde,
      fechaHasta: hasta,
      porPagina: 100,
    }),
    [hospitalId, desde, hasta],
  );

  const tieneVista = Boolean(vistaActiva);
  const opciones = useTurnos(opcionesQuery, {
    enabled: tieneVista && rangoValido,
  });
  const especialidades = useMemo(
    () => opcionesEspecialidades(opciones.data.filas),
    [opciones.data.filas],
  );

  const misTurnosQuery = useMemo<ListarTurnosQuery>(
    () => ({
      hospitalId,
      fechaDesde: desde,
      fechaHasta: hasta,
      ...(estadoFiltro ? { estado: estadoFiltro } : {}),
      ...(idEspecialidad ? { idEspecialidad } : {}),
      orden: 'fecha',
      direccion: ordenFecha.direction === 'ascending' ? 'asc' : 'desc',
      pagina,
      porPagina: POR_PAGINA,
    }),
    [
      hospitalId,
      desde,
      hasta,
      estadoFiltro,
      idEspecialidad,
      ordenFecha.direction,
      pagina,
    ],
  );

  const misTurnos = useTurnos(misTurnosQuery, {
    enabled: tieneVista && rangoValido,
  });
  const cancelarSolicitud = useCancelarTurnoSolicitud();

  function manejarOrden(siguiente: {
    column: string | number;
    direction: 'ascending' | 'descending';
  }) {
    const descriptor = siguienteDescriptor(
      ordenFecha,
      String(siguiente.column),
    );
    if (descriptor) setOrdenFecha(descriptor);
  }

  const totalPaginas = Math.max(
    1,
    Math.ceil(misTurnos.data.total / POR_PAGINA),
  );
  const hayFiltros = Boolean(
    estadoFiltro ||
    idEspecialidad ||
    desde !== desdeDefault ||
    hasta !== hastaDefault,
  );

  function cambiarDesde(valor: string) {
    setDesde(valor);
    if (valor && hasta && valor > hasta) setHasta(valor);
    setPagina(1);
  }

  function cambiarHasta(valor: string) {
    setHasta(valor);
    if (valor && desde && valor < desde) setDesde(valor);
    setPagina(1);
  }

  function cambiarEstado(valor: string) {
    setEstadoFiltro(valor as EstadoTurno | '');
    setPagina(1);
  }

  function limpiarFiltros() {
    setDesde(desdeDefault);
    setHasta(hastaDefault);
    setEstadoFiltro('');
    setIdEspecialidad('');
    setPagina(1);
  }

  function confirmarCancelacion() {
    if (!turnoACancelar) return;
    cancelarSolicitud.mutate(
      {
        id: turnoACancelar.id,
        payload: { hospitalId: turnoACancelar.idHospital },
      },
      {
        onSuccess: () => {
          setTurnoACancelar(null);
          if (misTurnos.data.filas.length === 1 && pagina > 1) {
            setPagina(pagina - 1);
          }
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Mis turnos</h1>
        <p className="text-sm text-primary-dark/60">
          Consultá tus reservas, filtrálas por fecha y estado, y cancelá las que
          todavía no fueron atendidas.
        </p>
      </header>

      <div className="space-y-4">
        <section className="space-y-3 rounded-xl border border-border bg-pure-white p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <FormField name="desde" label="Desde">
              <Input
                type="date"
                value={desde}
                onChange={(evento) => cambiarDesde(evento.target.value)}
              />
            </FormField>

            <FormField name="hasta" label="Hasta">
              <Input
                type="date"
                value={hasta}
                onChange={(evento) => cambiarHasta(evento.target.value)}
              />
            </FormField>

            <Select
              name="estado"
              label="Estado"
              value={estadoFiltro}
              onChange={cambiarEstado}
              options={[
                { value: '', label: 'Todos los estados' },
                ...ESTADOS_FILTRO.map((estado) => ({
                  value: estado,
                  label: etiquetaEstadoTurno(estado),
                })),
              ]}
            />

            <Select
              name="especialidad"
              label="Especialidad"
              value={idEspecialidad}
              onChange={(valor) => {
                setIdEspecialidad(valor);
                setPagina(1);
              }}
              options={[
                { value: '', label: 'Todas las especialidades' },
                ...especialidades.map((especialidad) => ({
                  value: especialidad.id,
                  label: especialidad.nombre,
                })),
              ]}
            />
          </div>

          {hayFiltros ? (
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onPress={limpiarFiltros}>
                Limpiar filtros
              </Button>
            </div>
          ) : null}
        </section>

        {rangoValido ? (
          <AsyncState
            isLoading={misTurnos.isPending}
            isError={misTurnos.isError}
            isEmpty={misTurnos.data.filas.length === 0}
            emptyMessage={
              hayFiltros
                ? 'No hay turnos con esos filtros.'
                : 'Todavía no solicitaste ningún turno.'
            }
            errorMessage="No se pudieron cargar tus turnos."
            onRetry={() => void misTurnos.refetch()}
          >
            <div className="space-y-4">
              <TableScrollHint>
                <Table>
                  <Table.ScrollContainer>
                    <Table.Content
                      aria-label="Mis turnos"
                      sortDescriptor={ordenFecha}
                      onSortChange={manejarOrden}
                      className="min-w-max"
                    >
                      <Table.Header>
                        <Table.Column id="acciones">Acciones</Table.Column>
                        <Table.Column id="fecha" isRowHeader allowsSorting>
                          {({ sortDirection }) => (
                            <Table.SortableColumnHeader
                              sortDirection={sortDirection}
                            >
                              Fecha
                            </Table.SortableColumnHeader>
                          )}
                        </Table.Column>
                        <Table.Column id="horario">Horario</Table.Column>
                        <Table.Column id="hospital">Hospital</Table.Column>
                        <Table.Column id="profesional">
                          Profesional
                        </Table.Column>
                        <Table.Column id="especialidad">
                          Especialidad
                        </Table.Column>
                        <Table.Column id="consultorio">
                          Consultorio
                        </Table.Column>
                        <Table.Column id="estado">Estado</Table.Column>
                      </Table.Header>
                      <Table.Body>
                        {misTurnos.data.filas.map((turno) => {
                          const sePuedeCancelar =
                            turno.estado === 'solicitado' &&
                            !turnoEnPasado(turno.fecha, turno.horaInicio);
                          return (
                            <Table.Row key={turno.id} id={turno.id}>
                              <Table.Cell>
                                <ActionMenu
                                  ariaLabel={`Acciones del turno del ${formatearFechaCorta(turno.fecha)}`}
                                  items={[
                                    ...(sePuedeCancelar
                                      ? [
                                          {
                                            id: 'cancelar',
                                            label: 'Cancelar',
                                            icon: (
                                              <XCircle className="size-4" />
                                            ),
                                            isDisabled:
                                              cancelarSolicitud.isPending,
                                            variant: 'danger' as const,
                                            onAction: () => {
                                              cancelarSolicitud.reset();
                                              setTurnoACancelar(turno);
                                            },
                                          },
                                        ]
                                      : []),
                                    {
                                      id: 'comprobante',
                                      label: 'Comprobante',
                                      icon: <Printer className="size-4" />,
                                      onAction: () =>
                                        navigate(
                                          `/dashboard/turnos/${turno.id}/comprobante?hospitalId=${turno.idHospital}`,
                                        ),
                                    },
                                  ]}
                                />
                              </Table.Cell>
                              <Table.Cell>
                                {formatearFechaCorta(turno.fecha)}
                              </Table.Cell>
                              <Table.Cell>
                                {rangoHorario(turno.horaInicio, turno.horaFin)}
                              </Table.Cell>
                              <Table.Cell>{turno.hospitalNombre}</Table.Cell>
                              <Table.Cell>
                                {turno.medicoApellido}, {turno.medicoNombre}
                              </Table.Cell>
                              <Table.Cell>
                                {turno.especialidadNombre}
                              </Table.Cell>
                              <Table.Cell>
                                {turno.consultorioNumero
                                  ? `Consultorio ${turno.consultorioNumero}`
                                  : 'Sin consultorio'}
                              </Table.Cell>
                              <Table.Cell>
                                <Chip
                                  size="sm"
                                  className={estiloEstadoTurno(turno.estado)}
                                >
                                  {etiquetaEstadoTurno(turno.estado)}
                                </Chip>
                              </Table.Cell>
                            </Table.Row>
                          );
                        })}
                      </Table.Body>
                    </Table.Content>
                  </Table.ScrollContainer>
                </Table>
              </TableScrollHint>

              <Pagination
                pagina={pagina}
                totalPaginas={totalPaginas}
                isLoading={misTurnos.isPending}
                onPageChange={setPagina}
                renderInfo={(paginaActual, paginas) =>
                  `Página ${paginaActual} de ${paginas} · ${misTurnos.data.total} turnos`
                }
              />
            </div>
          </AsyncState>
        ) : (
          <p className="rounded-lg border border-border bg-pure-white p-6 text-sm text-primary-dark/60">
            Elegí un rango de fechas válido: la fecha desde no puede ser
            posterior a la hasta.
          </p>
        )}
      </div>

      <Modal
        isOpen={turnoACancelar !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setTurnoACancelar(null);
        }}
        title="Cancelar solicitud de turno"
        description={
          turnoACancelar
            ? `${formatearFechaCorta(turnoACancelar.fecha)} · ${rangoHorario(
                turnoACancelar.horaInicio,
                turnoACancelar.horaFin,
              )} en ${turnoACancelar.hospitalNombre}`
            : undefined
        }
        isLoading={cancelarSolicitud.isPending}
        isError={cancelarSolicitud.isError}
        errorMessage="No se pudo cancelar la solicitud. Probá de nuevo."
        confirmLabel="Cancelar turno"
        confirmVariant="danger-soft"
        cancelLabel="Volver"
        onConfirm={confirmarCancelacion}
      >
        <p className="text-sm text-primary-dark/70">
          El turno vuelve a quedar disponible para otro paciente. Esta acción no
          se puede deshacer.
        </p>
      </Modal>
    </div>
  );
}
