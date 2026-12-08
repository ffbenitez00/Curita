import { Button } from '@heroui/react';
import { CalendarDays } from 'lucide-react';
import { useMemo, useState, type CSSProperties } from 'react';

import { AsyncState } from '@/components/dashboard/AsyncState';
import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import { CalendarioMes } from '@/components/turnos/CalendarioMes';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useAuth } from '@/context/AuthContext';
import { useVista } from '@/context/VistaContextValue';
import { useSolicitarTurno, useTurnos } from '@/hooks/useTurnos';
import {
  agruparTurnosPorProfesional,
  diaSemanaIso,
  filasDelMes,
  formatearFechaCorta,
  formatearFechaLarga,
  formatearHora,
  hoyGmt3,
  opcionesEspecialidades,
  opcionesHospitales,
  rangoHorario,
  rangoMes,
  sumarDias,
  turnoEnPasado,
} from '@/lib/turnos';
import type { ListarTurnosQuery, TurnoListado } from '@/types/turno';

const POR_PAGINA = 10;
/** Ventana de la consulta auxiliar que alimenta los selects. */
const DIAS_OPCIONES = 365 * 3;

/**
 * Portal del paciente: primero elige especialidad y hospital, despues navega un
 * calendario mensual y abre el detalle de un dia para reservar.
 *
 * La disponibilidad del mes se consulta aparte para marcar los dias con turnos.
 * El listado del dia se pagina de a 10 en el modal.
 */
export default function SolicitarTurno() {
  const { session } = useAuth();
  const { vistaActiva } = useVista();

  const hoy = hoyGmt3();
  const anioActual = Number(hoy.slice(0, 4));
  const mesActual = Number(hoy.slice(5, 7));

  const [anio, setAnio] = useState(anioActual);
  const [mes, setMes] = useState(mesActual);
  const [idEspecialidad, setIdEspecialidad] = useState('');
  const [idHospitalFiltro, setIdHospitalFiltro] = useState('');
  const [fechaSeleccionada, setFechaSeleccionada] = useState<string | null>(
    null,
  );
  const [pagina, setPagina] = useState(1);
  // Cambia en cada clic de día para barajar el orden de los profesionales.
  const [semillaProfesionales, setSemillaProfesionales] = useState(0);
  const [vista, setVista] = useState<'mes' | 'semana'>('mes');
  const [inicioSemanaActual, setInicioSemanaActual] = useState(() =>
    sumarDias(hoy, 1 - diaSemanaIso(hoy)),
  );

  const inicioSemana = (fecha: string) =>
    sumarDias(fecha, 1 - diaSemanaIso(fecha));

  // En `xl` el calendario crece en alto hasta ocupar el viewport. Como las
  // celdas son cuadradas, el ancho se deriva de esa altura y de las filas del
  // mes visible. El término de 3.5rem descuenta el padding y los gaps; el
  // mínimo de 28rem evita que el encabezado del calendario se parta en dos.
  const filasCalendario = filasDelMes(anio, mes);
  const altoGrilla = `calc(100dvh - 25rem - ${(filasCalendario - 1) * 0.25}rem)`;
  const estiloCalendario = {
    '--ancho-calendario': `max(28rem, calc(${altoGrilla} * 7 / ${filasCalendario} + 3.5rem))`,
  } as CSSProperties;

  const idPaciente = session?.persona.id ?? '';
  const hospitalVista = vistaActiva?.idHospital ?? undefined;

  // Consulta auxiliar de opciones: no se renderiza, solo alimenta los selects.
  // Se hace una sola vez sobre una ventana amplia para que las especialidades y
  // hospitales no dependan del mes visible.
  const opcionesQuery = useMemo<ListarTurnosQuery>(
    () => ({
      hospitalId: hospitalVista,
      fechaDesde: hoy,
      fechaHasta: sumarDias(hoy, DIAS_OPCIONES),
      estado: 'disponible',
      porPagina: 100,
    }),
    [hospitalVista, hoy],
  );

  const tienePaciente = Boolean(idPaciente);
  const opciones = useTurnos(opcionesQuery, { enabled: tienePaciente });
  const filasOpciones = opciones.data.filas;

  const especialidades = useMemo(
    () => opcionesEspecialidades(filasOpciones),
    [filasOpciones],
  );

  const hospitalesDisponibles = useMemo(
    () =>
      idEspecialidad ? opcionesHospitales(filasOpciones, idEspecialidad) : [],
    [filasOpciones, idEspecialidad],
  );

  const filtrosCompletos = Boolean(idEspecialidad && idHospitalFiltro);
  const rango = useMemo(() => rangoMes(anio, mes), [anio, mes]);

  // Disponibilidad del mes visible: alimenta los puntos del calendario. El
  // listado del dia se consulta por separado para paginar sin ese tope.
  const turnosDelMesQuery = useMemo<ListarTurnosQuery>(
    () => ({
      hospitalId: idHospitalFiltro || undefined,
      fechaDesde: rango.desde,
      fechaHasta: rango.hasta,
      estado: 'disponible',
      ...(idEspecialidad ? { idEspecialidad } : {}),
      porPagina: 100,
    }),
    [idHospitalFiltro, idEspecialidad, rango.desde, rango.hasta],
  );

  const turnosDelMes = useTurnos(turnosDelMesQuery, {
    enabled: tienePaciente && filtrosCompletos,
  });

  const turnosPorDia = useMemo(() => {
    const porDia = new Map<string, number>();
    for (const turno of turnosDelMes.data.filas) {
      porDia.set(turno.fecha, (porDia.get(turno.fecha) ?? 0) + 1);
    }
    return porDia;
  }, [turnosDelMes.data.filas]);

  const finSemana = sumarDias(inicioSemanaActual, 6);
  const turnosSemanaQuery = useMemo<ListarTurnosQuery>(
    () => ({
      hospitalId: idHospitalFiltro || undefined,
      fechaDesde: inicioSemanaActual,
      fechaHasta: finSemana,
      estado: 'disponible',
      ...(idEspecialidad ? { idEspecialidad } : {}),
      porPagina: 100,
    }),
    [idHospitalFiltro, idEspecialidad, inicioSemanaActual, finSemana],
  );

  const turnosSemana = useTurnos(turnosSemanaQuery, {
    enabled: tienePaciente && filtrosCompletos && vista === 'semana',
  });

  const diasSemana = useMemo(
    () => Array.from({ length: 7 }, (_, i) => sumarDias(inicioSemanaActual, i)),
    [inicioSemanaActual],
  );

  const muestrasSemana = useMemo(() => {
    const porDia = new Map<string, { muestras: string[]; total: number }>();
    for (const dia of diasSemana) {
      porDia.set(dia, { muestras: [], total: 0 });
    }
    const ordenados = [...turnosSemana.data.filas].sort((a, b) => {
      if (a.fecha !== b.fecha) return a.fecha.localeCompare(b.fecha);
      if (a.horaInicio !== b.horaInicio)
        return a.horaInicio.localeCompare(b.horaInicio);
      return `${a.medicoApellido} ${a.medicoNombre}`.localeCompare(
        `${b.medicoApellido} ${b.medicoNombre}`,
        'es',
      );
    });
    for (const turno of ordenados) {
      const entrada = porDia.get(turno.fecha);
      if (!entrada) continue;
      entrada.total += 1;
      if (entrada.muestras.length < 3) {
        entrada.muestras.push(
          `${formatearHora(turno.horaInicio)} · ${turno.medicoApellido}, ${turno.medicoNombre}`,
        );
      }
    }
    return porDia;
  }, [turnosSemana.data.filas, diasSemana]);

  const turnosDelDiaQuery = useMemo<ListarTurnosQuery>(
    () => ({
      hospitalId: idHospitalFiltro || undefined,
      fechaDesde: fechaSeleccionada ?? '',
      fechaHasta: fechaSeleccionada ?? '',
      estado: 'disponible',
      ...(idEspecialidad ? { idEspecialidad } : {}),
      pagina,
      porPagina: POR_PAGINA,
    }),
    [fechaSeleccionada, idHospitalFiltro, idEspecialidad, pagina],
  );

  const turnosDelDia = useTurnos(turnosDelDiaQuery, {
    enabled: Boolean(tienePaciente && fechaSeleccionada && filtrosCompletos),
  });
  const solicitar = useSolicitarTurno();

  const totalPaginas = Math.max(
    1,
    Math.ceil(turnosDelDia.data.total / POR_PAGINA),
  );

  const gruposDelDia = useMemo(
    () =>
      agruparTurnosPorProfesional(
        turnosDelDia.data.filas,
        semillaProfesionales,
      ),
    [turnosDelDia.data.filas, semillaProfesionales],
  );

  const nombreEspecialidad =
    especialidades.find((especialidad) => especialidad.id === idEspecialidad)
      ?.nombre ?? 'Especialidad';
  const hospitalSeleccionado =
    hospitalesDisponibles.find(
      (hospital) => hospital.id === idHospitalFiltro,
    ) ?? null;
  const nombreHospital = hospitalSeleccionado?.nombre ?? 'Hospital';

  const hayFiltros = Boolean(idEspecialidad || idHospitalFiltro);

  function cambiarEspecialidad(valor: string) {
    setIdEspecialidad(valor);
    setIdHospitalFiltro('');
    setFechaSeleccionada(null);
    setPagina(1);
  }

  function cambiarHospital(valor: string) {
    setIdHospitalFiltro(valor);
    setFechaSeleccionada(null);
    setPagina(1);
  }

  function cambiarMes(nuevoAnio: number, nuevoMes: number) {
    setAnio(nuevoAnio);
    setMes(nuevoMes);
    setFechaSeleccionada(null);
    setPagina(1);
  }

  function cambiarVista(nuevaVista: 'mes' | 'semana') {
    setVista(nuevaVista);
    if (nuevaVista === 'semana') {
      const referencia = fechaSeleccionada ?? hoy;
      setInicioSemanaActual(inicioSemana(referencia));
    }
  }

  function moverSemana(dias: number) {
    setInicioSemanaActual((actual) => sumarDias(actual, dias));
  }

  function seleccionarDia(fecha: string) {
    setFechaSeleccionada(fecha);
    setSemillaProfesionales((prev) => (prev + 1) | 0);
    setPagina(1);
    setInicioSemanaActual(inicioSemana(fecha));
  }

  function limpiarFiltros() {
    setIdEspecialidad('');
    setIdHospitalFiltro('');
    setFechaSeleccionada(null);
    setAnio(anioActual);
    setMes(mesActual);
    setPagina(1);
    setVista('mes');
    setInicioSemanaActual(inicioSemana(hoy));
  }

  function pedirTurno(turno: TurnoListado) {
    if (!idPaciente) return;
    solicitar.mutate(
      {
        id: turno.id,
        payload: { hospitalId: turno.idHospital, idPaciente },
      },
      {
        onSuccess: () => {
          if (turnosDelDia.data.filas.length === 1 && pagina > 1) {
            setPagina(pagina - 1);
          }
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Solicitar turno</h1>
        <p className="text-sm text-primary-dark/60">
          Elegí una especialidad y un hospital para ver el calendario de turnos
          disponibles.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-[16rem_minmax(0,1fr)] md:items-start">
        <section className="space-y-3 rounded-xl border border-border bg-pure-white p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-1">
            <Select
              name="especialidad"
              label="Especialidad"
              value={idEspecialidad}
              onChange={cambiarEspecialidad}
              isDisabled={
                opciones.isPending ||
                opciones.isError ||
                especialidades.length === 0
              }
              placeholder={
                opciones.isPending
                  ? 'Cargando especialidades…'
                  : 'Elegí una especialidad'
              }
              options={especialidades.map((especialidad) => ({
                value: especialidad.id,
                label: especialidad.nombre,
              }))}
            />

            <Select
              name="hospital"
              label="Hospital"
              value={idHospitalFiltro}
              onChange={cambiarHospital}
              isDisabled={!idEspecialidad || hospitalesDisponibles.length === 0}
              placeholder={
                idEspecialidad
                  ? 'Elegí un hospital'
                  : 'Elegí primero una especialidad'
              }
              options={hospitalesDisponibles.map((hospital) => ({
                value: hospital.id,
                label: hospital.nombre,
              }))}
              startContent={
                hospitalSeleccionado ? (
                  <HospitalLogo
                    logoUrl={hospitalSeleccionado.logoUrl ?? null}
                    nombre={hospitalSeleccionado.nombre}
                    size="xs"
                  />
                ) : undefined
              }
            />
          </div>

          {opciones.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2"
            >
              <p className="text-sm text-red-700">
                No se pudieron cargar las especialidades y hospitales.
              </p>
              <Button
                variant="secondary"
                size="sm"
                onPress={() => void opciones.refetch()}
              >
                Reintentar
              </Button>
            </div>
          ) : null}

          {!opciones.isPending &&
          !opciones.isError &&
          especialidades.length === 0 ? (
            <p className="text-sm text-primary-dark/60">
              No hay turnos disponibles en los próximos meses.
            </p>
          ) : null}

          {hayFiltros ? (
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onPress={limpiarFiltros}>
                Limpiar filtros
              </Button>
            </div>
          ) : null}
        </section>

        {filtrosCompletos ? (
          <section
            className="space-y-4 rounded-xl border border-border bg-pure-white p-4 md:max-w-2xl xl:max-w-[var(--ancho-calendario)]"
            style={estiloCalendario}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-border p-0.5">
                <button
                  type="button"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    vista === 'mes'
                      ? 'bg-primary-dark text-pure-white'
                      : 'text-primary-dark/70 hover:bg-primary-lighter'
                  }`}
                  onClick={() => cambiarVista('mes')}
                >
                  Mes
                </button>
                <button
                  type="button"
                  className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    vista === 'semana'
                      ? 'bg-primary-dark text-pure-white'
                      : 'text-primary-dark/70 hover:bg-primary-lighter'
                  }`}
                  onClick={() => cambiarVista('semana')}
                >
                  Semana
                </button>
              </div>
            </div>

            {vista === 'mes' ? (
              <>
                <CalendarioMes
                  anio={anio}
                  mes={mes}
                  hoy={hoy}
                  fechaSeleccionada={fechaSeleccionada}
                  turnosPorDia={turnosPorDia}
                  onCambiarMes={cambiarMes}
                  onSeleccionarDia={seleccionarDia}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <p className="text-xs text-primary-dark/60">
                    Los días resaltados tienen turnos disponibles. Elegí un día
                    para ver el detalle.
                  </p>
                  {turnosDelMes.isPending ? (
                    <span className="text-xs text-primary-dark/50">
                      Cargando disponibilidad…
                    </span>
                  ) : null}
                </div>

                {turnosDelMes.isError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2"
                  >
                    <p className="text-sm text-red-700">
                      No se pudo cargar la disponibilidad del mes. Igual podés
                      elegir un día.
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onPress={() => void turnosDelMes.refetch()}
                    >
                      Reintentar
                    </Button>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onPress={() => moverSemana(-7)}
                    aria-label="Semana anterior"
                  >
                    Anterior
                  </Button>
                  <p className="text-sm font-medium">
                    {formatearFechaCorta(inicioSemanaActual)} –{' '}
                    {formatearFechaCorta(finSemana)}
                  </p>
                  <Button
                    variant="ghost"
                    size="sm"
                    onPress={() => moverSemana(7)}
                    aria-label="Semana siguiente"
                  >
                    Siguiente
                  </Button>
                </div>

                {turnosSemana.isError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2"
                  >
                    <p className="text-sm text-red-700">
                      No se pudo cargar la disponibilidad de la semana.
                    </p>
                    <Button
                      variant="secondary"
                      size="sm"
                      onPress={() => void turnosSemana.refetch()}
                    >
                      Reintentar
                    </Button>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-1">
                  {diasSemana.map((dia) => {
                    const info = muestrasSemana.get(dia) ?? {
                      muestras: [],
                      total: 0,
                    };
                    const pasado = dia < hoy;
                    const seleccionado = fechaSeleccionada === dia;
                    const disponible = info.total > 0 && !pasado;
                    return (
                      <button
                        key={dia}
                        type="button"
                        disabled={pasado}
                        onClick={() => seleccionarDia(dia)}
                        className={`rounded-xl border p-3 text-left transition-colors ${
                          seleccionado
                            ? 'border-primary-dark bg-primary-dark/5'
                            : disponible
                              ? 'border-emerald-300 bg-emerald-50 hover:bg-emerald-100'
                              : 'border-border bg-pure-white'
                        } ${pasado ? 'cursor-not-allowed opacity-50' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">
                            {formatearFechaLarga(dia)}
                          </span>
                          {info.total > 0 ? (
                            <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white">
                              {info.total}
                            </span>
                          ) : (
                            <span className="text-xs text-primary-dark/50">
                              Sin turnos
                            </span>
                          )}
                        </div>
                        {info.muestras.length > 0 ? (
                          <ul className="mt-2 space-y-1 text-sm text-primary-dark/80">
                            {info.muestras.map((muestra, idx) => (
                              <li key={`${dia}-${idx}`}>{muestra}</li>
                            ))}
                            {info.total > info.muestras.length ? (
                              <li className="font-medium text-emerald-700">
                                +{info.total - info.muestras.length} más
                              </li>
                            ) : null}
                          </ul>
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {turnosSemana.isPending ? (
                  <p className="text-xs text-primary-dark/50">
                    Cargando disponibilidad de la semana…
                  </p>
                ) : null}

                <p className="text-xs text-primary-dark/60">
                  Se muestran hasta 3 horarios por día. Elegí un día para ver
                  todos los turnos disponibles.
                </p>
              </div>
            )}
          </section>
        ) : (
          <section className="flex items-start gap-3 rounded-xl border border-border bg-pure-white p-6 md:max-w-2xl">
            <CalendarDays
              className="mt-0.5 size-5 shrink-0 text-primary-dark/60"
              aria-hidden="true"
            />
            <div>
              <p className="font-medium">Elegí especialidad y hospital</p>
              <p className="text-sm text-primary-dark/60">
                El calendario se habilita cuando completás los dos filtros.
              </p>
            </div>
          </section>
        )}
      </div>

      <Modal
        isOpen={fechaSeleccionada !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setFechaSeleccionada(null);
        }}
        title={
          fechaSeleccionada
            ? formatearFechaLarga(fechaSeleccionada)
            : 'Turnos disponibles'
        }
        description={`${nombreEspecialidad} · ${nombreHospital}`}
        cancelLabel="Cerrar"
      >
        <AsyncState
          isLoading={turnosDelDia.isPending}
          isError={turnosDelDia.isError}
          isEmpty={turnosDelDia.data.filas.length === 0}
          emptyMessage="No hay turnos disponibles para este día."
          errorMessage="No se pudieron cargar los turnos del día."
          onRetry={() => void turnosDelDia.refetch()}
        >
          <div className="space-y-3">
            <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
              {gruposDelDia.map((grupo) => (
                <section key={grupo.idPersona} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold">
                      {grupo.medicoApellido}, {grupo.medicoNombre}
                    </h3>
                    <span className="shrink-0 text-xs text-primary-dark/50">
                      {grupo.turnos.length} turno
                      {grupo.turnos.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {grupo.turnos.map((turno) => {
                      // Los turnos de hoy cuya hora ya pasó se muestran en gris
                      // y sin acción: el server los rechaza y no tiene sentido
                      // ofrecerlos.
                      const pasado = turnoEnPasado(
                        turno.fecha,
                        turno.horaInicio,
                      );
                      return (
                        <div
                          key={turno.id}
                          className={`flex flex-col gap-3 rounded-xl border border-border bg-pure-white p-3 sm:flex-row sm:items-center sm:justify-between ${
                            pasado ? 'opacity-60' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-semibold">
                              {rangoHorario(turno.horaInicio, turno.horaFin)}
                            </p>
                            <p className="truncate text-xs text-primary-dark/50">
                              {turno.especialidadNombre} ·{' '}
                              {turno.consultorioNumero
                                ? `Consultorio ${turno.consultorioNumero}`
                                : 'Sin consultorio'}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant={pasado ? 'secondary' : 'primary'}
                            isDisabled={
                              pasado || solicitar.isPending || !idPaciente
                            }
                            onPress={() => pedirTurno(turno)}
                          >
                            {pasado ? 'No disponible' : 'Solicitar'}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            <Pagination
              pagina={pagina}
              totalPaginas={totalPaginas}
              isLoading={turnosDelDia.isPending}
              onPageChange={setPagina}
              renderInfo={(paginaActual, paginas) =>
                `Página ${paginaActual} de ${paginas} · ${turnosDelDia.data.total} turnos`
              }
            />
          </div>
        </AsyncState>
      </Modal>
    </div>
  );
}
