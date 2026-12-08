import { Button, Input } from '@heroui/react';
import { Plus, Send, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { SeleccionHospital } from '@/components/hospitales/SeleccionHospital';
import { AsignarTurnoModal } from '@/components/recepcion/AsignarTurnoModal';
import { TandaFormModal } from '@/components/turnos/TandaFormModal';
import type { TandaFormPayload } from '@/components/turnos/TandaFormModal';
import { TandaResultadoModal } from '@/components/turnos/TandaResultadoModal';
import { TurnoConsultorioModal } from '@/components/turnos/TurnoConsultorioModal';
import { TurnosCalendar } from '@/components/turnos/TurnosCalendar';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { usePacientes } from '@/hooks/usePacientes';
import { useHospitalScope } from '@/hooks/useHospitalScope';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import {
  useActualizarConsultorio,
  useAsignarTurnoManual,
  useCatalogoTanda,
  useConsultorios,
  useCrearConsultorio,
  useCrearTanda,
  useDarDeBajaTurnos,
  usePublicarTurnos,
  useTurnos,
} from '@/hooks/useTurnos';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import {
  contarDias,
  ETIQUETAS_ESTADO_TURNO,
  generarRango,
  hoyGmt3,
  puedeDarseDeBaja,
  puedePublicarse,
  sumarDias,
} from '@/lib/turnos';
import type {
  CrearTandaResponse,
  EstadoTurno,
  ListarTurnosQuery,
  TurnoListado,
} from '@/types/turno';

const DIAS_RANGO = 14;
const MAX_DIAS_RANGO = 31;

const OPCIONES_ESTADO: { value: string; label: string }[] = [
  { value: '', label: 'Todos los estados' },
  ...(Object.entries(ETIQUETAS_ESTADO_TURNO) as [EstadoTurno, string][]).map(
    ([value, label]) => ({ value, label }),
  ),
];

/**
 * Calendario de programacion del HOSPITAL_ADMIN: alta de tandas, edicion del
 * consultorio por turno y baja multiple de los turnos habilitados.
 */
export default function Turnos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tienePermiso = useTienePermiso();
  const puedeProgramar = tienePermiso('turnos.programar');
  const puedeGestionar = tienePermiso('turnos.gestionar');
  const puedeVerTurnos = tienePermiso('turnos.ver');
  const puedeAsignar = tienePermiso('turnos.asignar');

  const {
    hospitalId,
    hospitales,
    isPending: cargandoHospitales,
    requiereSeleccion,
    esGlobal,
    puedeCambiarPorContexto,
  } = useHospitalScope();

  const hoy = hoyGmt3();
  const desde = searchParams.get('desde') ?? hoy;
  const hasta = searchParams.get('hasta') ?? sumarDias(hoy, DIAS_RANGO - 1);
  const idPersonaFiltro = searchParams.get('idPersona') ?? '';
  const idEspecialidadFiltro = searchParams.get('idEspecialidad') ?? '';
  const estadoFiltro = (searchParams.get('estado') ?? '') as EstadoTurno | '';

  const puedeCargarDatosTurnos =
    Boolean(hospitalId) && (puedeVerTurnos || puedeProgramar || puedeGestionar);
  // El catálogo de la tanda sale del propio módulo de turnos: recepción puede
  // programar con `turnos.programar` sin `usuarios.ver` ni `profesionales.ver`.
  const catalogoTanda = useCatalogoTanda(hospitalId, {
    enabled: puedeCargarDatosTurnos && puedeProgramar,
  });
  const { medicos, especialidades } = catalogoTanda;
  const { consultorios } = useConsultorios(hospitalId, {
    enabled: puedeCargarDatosTurnos,
  });

  const rango = useMemo(
    () => generarRango(desde, hasta, MAX_DIAS_RANGO),
    [desde, hasta],
  );

  let errorRango: string | undefined;
  if (!hospitalId) {
    errorRango = undefined;
  } else if (contarDias(desde, hasta) === 0) {
    errorRango = 'Indicá un rango de fechas válido.';
  } else if (contarDias(desde, hasta) > MAX_DIAS_RANGO) {
    errorRango = `El rango no puede superar los ${MAX_DIAS_RANGO} días.`;
  }

  const query = useMemo<ListarTurnosQuery>(
    () => ({
      hospitalId,
      fechaDesde: desde,
      fechaHasta: hasta,
      ...(idPersonaFiltro ? { idPersona: idPersonaFiltro } : {}),
      ...(idEspecialidadFiltro ? { idEspecialidad: idEspecialidadFiltro } : {}),
      ...(estadoFiltro ? { estado: estadoFiltro } : {}),
      porPagina: 100,
    }),
    [
      hospitalId,
      desde,
      hasta,
      idPersonaFiltro,
      idEspecialidadFiltro,
      estadoFiltro,
    ],
  );

  const { data, isPending, isError, refetch } = useTurnos(query, {
    enabled: puedeCargarDatosTurnos && !errorRango,
  });

  const crearTanda = useCrearTanda();
  const crearConsultorio = useCrearConsultorio();
  const actualizarConsultorio = useActualizarConsultorio();
  const darDeBaja = useDarDeBajaTurnos();
  const publicar = usePublicarTurnos();
  const asignar = useAsignarTurnoManual();

  const [turnoAsignando, setTurnoAsignando] = useState<TurnoListado | null>(
    null,
  );
  const [busquedaAsignacion, setBusquedaAsignacion] = useState('');
  const pacientesAsignacion = usePacientes(
    {
      search: busquedaAsignacion.trim() || undefined,
      pagina: 1,
      porPagina: 20,
    },
    {
      enabled: Boolean(turnoAsignando) && busquedaAsignacion.trim().length >= 2,
    },
  );

  const [tandaAbierta, setTandaAbierta] = useState(false);
  const [tandaKey, setTandaKey] = useState(0);
  const [resultadoTanda, setResultadoTanda] =
    useState<CrearTandaResponse | null>(null);
  const [turnoEditando, setTurnoEditando] = useState<TurnoListado | null>(null);
  const [bajaAbierta, setBajaAbierta] = useState(false);
  const [publicacionAbierta, setPublicacionAbierta] = useState(false);
  const [seleccionadosRaw, setSeleccionadosRaw] = useState<Set<string>>(
    new Set(),
  );
  const [numeroConsultorio, setNumeroConsultorio] = useState('');
  const [errorConsultorio, setErrorConsultorio] = useState<string>();

  const seleccionables = useMemo(
    () =>
      new Set(
        data.filas
          .filter((turno) => puedeDarseDeBaja(turno.estado))
          .map((turno) => turno.id),
      ),
    [data.filas],
  );
  const seleccionados = useMemo(
    () => new Set([...seleccionadosRaw].filter((id) => seleccionables.has(id))),
    [seleccionadosRaw, seleccionables],
  );
  // Solo los inactivos se publican; el resto de la seleccion sigue disponible
  // para la baja o el cambio de consultorio.
  const seleccionadosPublicables = useMemo(
    () =>
      data.filas
        .filter(
          (turno) =>
            seleccionados.has(turno.id) && puedePublicarse(turno.estado),
        )
        .map((turno) => turno.id),
    [data.filas, seleccionados],
  );

  // El listado ya trae los nombres del join: la agenda de recepción no debe
  // depender de los catálogos reservados a who gestiona las tandas.
  const nombresMedicos = useMemo(
    () =>
      Object.fromEntries(
        data.filas.map((turno) => [
          turno.idPersona,
          `${turno.medicoApellido}, ${turno.medicoNombre}`,
        ]),
      ),
    [data.filas],
  );

  const nombresEspecialidades = useMemo(
    () =>
      Object.fromEntries(
        data.filas.map((turno) => [
          turno.idEspecialidad,
          turno.especialidadNombre,
        ]),
      ),
    [data.filas],
  );

  const numerosConsultorios = useMemo(
    () =>
      Object.fromEntries(
        consultorios.map((consultorio) => [
          consultorio.id,
          String(consultorio.numero),
        ]),
      ),
    [consultorios],
  );

  function setParam(nombre: string, valor: string) {
    const next = new URLSearchParams(searchParams);
    if (valor) {
      next.set(nombre, valor);
    } else {
      next.delete(nombre);
    }
    setSearchParams(next, { replace: true });
    setSeleccionadosRaw(new Set());
  }

  function cambiarHospital(id: string) {
    const next = new URLSearchParams(searchParams);
    if (id) {
      next.set('hospitalId', id);
    } else {
      next.delete('hospitalId');
    }
    next.delete('idPersona');
    next.delete('idEspecialidad');
    next.delete('estado');
    next.delete('pagina');
    setSearchParams(next, { replace: true });
    setSeleccionadosRaw(new Set());
  }

  function moverRango(dias: number) {
    const next = new URLSearchParams(searchParams);
    next.set('desde', sumarDias(desde, dias));
    next.set('hasta', sumarDias(hasta, dias));
    setSearchParams(next, { replace: true });
    setSeleccionadosRaw(new Set());
  }

  function irAHoy() {
    const next = new URLSearchParams(searchParams);
    next.set('desde', hoy);
    next.set('hasta', sumarDias(hoy, DIAS_RANGO - 1));
    setSearchParams(next, { replace: true });
    setSeleccionadosRaw(new Set());
  }

  function toggleTurno(idTurno: string) {
    setSeleccionadosRaw((prev) => {
      const next = new Set(prev);
      if (next.has(idTurno)) next.delete(idTurno);
      else next.add(idTurno);
      return next;
    });
  }

  function toggleDia(idsDia: string[]) {
    setSeleccionadosRaw((prev) => {
      const next = new Set(prev);
      const todos = idsDia.every((id) => next.has(id));
      for (const id of idsDia) {
        if (todos) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  }

  function abrirAsignacion(turno: TurnoListado) {
    asignar.reset();
    setBusquedaAsignacion('');
    setTurnoAsignando(turno);
  }

  function confirmarAsignacion(idPaciente: string) {
    if (!turnoAsignando) return;
    asignar.mutate(
      { hospitalId, idTurno: turnoAsignando.id, idPaciente },
      { onSuccess: () => setTurnoAsignando(null) },
    );
  }

  function abrirTanda() {
    crearTanda.reset();
    setTandaKey((key) => key + 1);
    setTandaAbierta(true);
  }

  function enviarTanda(payload: TandaFormPayload) {
    crearTanda.mutate(
      { hospitalId, ...payload },
      {
        onSuccess: (resultado) => {
          setTandaAbierta(false);
          setResultadoTanda(resultado);
        },
      },
    );
  }

  function guardarConsultorio(idConsultorio: string | null) {
    if (!turnoEditando) return;
    actualizarConsultorio.mutate(
      { id: turnoEditando.id, payload: { hospitalId, idConsultorio } },
      { onSuccess: () => setTurnoEditando(null) },
    );
  }

  function crearNuevoConsultorio(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const numero = Number(numeroConsultorio);
    if (!Number.isInteger(numero) || numero < 1) {
      setErrorConsultorio('Ingresá un número de consultorio válido.');
      return;
    }
    if (!hospitalId) return;

    setErrorConsultorio(undefined);
    crearConsultorio.mutate(
      { hospitalId, numero },
      {
        onSuccess: () => setNumeroConsultorio(''),
        onError: () => setErrorConsultorio(undefined),
      },
    );
  }

  function confirmarBaja() {
    darDeBaja.mutate(
      { hospitalId, ids: [...seleccionados] },
      {
        onSuccess: () => {
          setBajaAbierta(false);
          setSeleccionadosRaw(new Set());
        },
      },
    );
  }

  function confirmarPublicacion() {
    if (seleccionadosPublicables.length === 0) return;

    publicar.mutate(
      { hospitalId, ids: seleccionadosPublicables },
      {
        onSuccess: () => {
          setPublicacionAbierta(false);
          setSeleccionadosRaw(new Set());
        },
      },
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Turnos</h1>
          <p className="text-sm text-primary-dark/60">
            Programá tandas por médico y especialidad, asigná consultorios y dá
            de baja turnos habilitados.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <HospitalScopeSelect
            hospitales={hospitales}
            value={hospitalId}
            onChange={cambiarHospital}
            isLoading={cargandoHospitales}
            esGlobal={esGlobal}
            puedeCambiarPorContexto={puedeCambiarPorContexto}
            className="w-full sm:w-72"
          />
          {puedeProgramar ? (
            <Button variant="primary" onPress={abrirTanda}>
              <Plus className="size-4" aria-hidden="true" />
              Programar tanda
            </Button>
          ) : null}
        </div>
      </header>

      {requiereSeleccion ? (
        <SeleccionHospital
          hospitales={hospitales}
          isLoading={cargandoHospitales}
          onSelect={cambiarHospital}
          titulo="Elegí un hospital para ver los turnos"
        />
      ) : !hospitalId ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-sm text-primary-dark/60">
          {cargandoHospitales
            ? 'Cargando hospitales...'
            : 'No hay un hospital disponible para esta sección.'}
        </p>
      ) : !puedeCargarDatosTurnos ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-sm text-primary-dark/60">
          Tu rol actual no tiene permiso para ver turnos de este hospital.
        </p>
      ) : (
        <>
          <section className="space-y-3 rounded-xl border border-border bg-pure-white p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
              <FormField name="desde" label="Desde">
                <Input
                  type="date"
                  value={desde}
                  onChange={(evento) => setParam('desde', evento.target.value)}
                />
              </FormField>

              <FormField name="hasta" label="Hasta">
                <Input
                  type="date"
                  value={hasta}
                  onChange={(evento) => setParam('hasta', evento.target.value)}
                />
              </FormField>

              <Select
                name="idPersona"
                label="Médico"
                value={idPersonaFiltro}
                onChange={(valor) => setParam('idPersona', valor)}
                options={[
                  { value: '', label: 'Todos los médicos' },
                  ...medicos.map((medico) => ({
                    value: medico.idPersona,
                    label: `${medico.apellido}, ${medico.nombre}`,
                  })),
                ]}
              />

              <Select
                name="idEspecialidad"
                label="Especialidad"
                value={idEspecialidadFiltro}
                onChange={(valor) => setParam('idEspecialidad', valor)}
                options={[
                  { value: '', label: 'Todas las especialidades' },
                  ...especialidades.map((especialidad) => ({
                    value: especialidad.id,
                    label: especialidad.nombre,
                  })),
                ]}
              />

              <Select
                name="estado"
                label="Estado"
                value={estadoFiltro}
                onChange={(valor) => setParam('estado', valor)}
                options={OPCIONES_ESTADO}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onPress={() => moverRango(-7)}
              >
                Semana anterior
              </Button>
              <Button variant="secondary" size="sm" onPress={irAHoy}>
                Hoy
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onPress={() => moverRango(7)}
              >
                Semana siguiente
              </Button>
            </div>

            {errorRango ? (
              <p role="alert" className="text-sm text-red-600">
                {errorRango}
              </p>
            ) : null}
          </section>

          {!errorRango && seleccionados.size > 0 && puedeGestionar ? (
            <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary-dark/20 bg-pale-grey px-4 py-3">
              <p className="text-sm font-medium">
                {seleccionados.size} turno
                {seleccionados.size === 1 ? '' : 's'} seleccionado
                {seleccionados.size === 1 ? '' : 's'}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={() => setSeleccionadosRaw(new Set())}
                >
                  Limpiar
                </Button>
                {seleccionadosPublicables.length > 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onPress={() => {
                      publicar.reset();
                      setPublicacionAbierta(true);
                    }}
                  >
                    <Send className="size-4" aria-hidden="true" />
                    Publicar ({seleccionadosPublicables.length})
                  </Button>
                ) : null}
                <Button
                  variant="danger-soft"
                  size="sm"
                  onPress={() => {
                    darDeBaja.reset();
                    setBajaAbierta(true);
                  }}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Dar de baja
                </Button>
              </div>
            </div>
          ) : null}

          {!errorRango ? (
            <>
              <TurnosCalendar
                dias={rango}
                turnos={data.filas}
                nombresMedicos={nombresMedicos}
                nombresEspecialidades={nombresEspecialidades}
                numerosConsultorios={numerosConsultorios}
                seleccionados={seleccionados}
                onToggle={toggleTurno}
                onToggleDia={toggleDia}
                onEditarConsultorio={setTurnoEditando}
                puedeAsignar={puedeAsignar}
                onAsignarPaciente={abrirAsignacion}
                puedeEditarConsultorio={puedeGestionar}
                isLoading={isPending}
                isError={isError}
                onRetry={() => void refetch()}
              />

              {data.total > data.filas.length ? (
                <p className="text-sm text-primary-dark/60">
                  Mostrando los primeros {data.filas.length} de {data.total}{' '}
                  turnos. Acotá el rango para verlos todos.
                </p>
              ) : null}
            </>
          ) : null}

          {puedeProgramar ? (
            <section className="space-y-4 rounded-xl border border-border bg-pure-white p-4">
              <div>
                <h2 className="text-lg font-semibold">Consultorios</h2>
                <p className="text-sm text-primary-dark/60">
                  Alta de consultorios del hospital. Después podés asignarlos a
                  una tanda o a un turno suelto.
                </p>
              </div>

              <form
                onSubmit={crearNuevoConsultorio}
                noValidate
                className="flex flex-wrap items-end gap-3"
              >
                <FormField
                  name="numeroConsultorio"
                  label="Número de consultorio"
                  isRequired
                  errorMessage={errorConsultorio}
                  className="w-full sm:w-48"
                >
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    value={numeroConsultorio}
                    onChange={(evento) => {
                      setNumeroConsultorio(evento.target.value);
                      setErrorConsultorio(undefined);
                    }}
                  />
                </FormField>
                <Button
                  type="submit"
                  variant="secondary"
                  isDisabled={crearConsultorio.isPending}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Agregar consultorio
                </Button>
              </form>

              {crearConsultorio.isError ? (
                <p role="alert" className="text-sm text-red-600">
                  {mensajeDeError(crearConsultorio.error)}
                </p>
              ) : null}

              {consultorios.length === 0 ? (
                <p className="text-sm text-primary-dark/60">
                  Todavía no hay consultorios en este hospital.
                </p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {consultorios.map((consultorio) => (
                    <li
                      key={consultorio.id}
                      className="rounded-lg border border-border bg-pale-grey/40 px-3 py-1.5 text-sm"
                    >
                      Consultorio {consultorio.numero}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </>
      )}

      {puedeProgramar ? (
        <TandaFormModal
          key={tandaKey}
          isOpen={tandaAbierta}
          onOpenChange={setTandaAbierta}
          medicos={medicos}
          especialidades={especialidades}
          consultorios={consultorios}
          cargandoMedicos={catalogoTanda.isPending}
          isSubmitting={crearTanda.isPending}
          errorMessage={mensajeDeError(crearTanda.error)}
          erroresCampo={erroresPorCampo(crearTanda.error)}
          onSubmit={enviarTanda}
        />
      ) : null}

      <AsignarTurnoModal
        key={turnoAsignando?.id ?? 'asignar-turno-vacio'}
        isOpen={Boolean(turnoAsignando)}
        titulo="Brindar turno a un paciente"
        onOpenChange={(abierto) => {
          if (!abierto) setTurnoAsignando(null);
        }}
        turno={turnoAsignando}
        busqueda={busquedaAsignacion}
        onBuscar={setBusquedaAsignacion}
        pacientes={pacientesAsignacion.data.filas}
        buscandoPacientes={pacientesAsignacion.isPending}
        permitirAltaPersona={false}
        onRegistrarPaciente={() => {
          setTurnoAsignando(null);
          navigate('/dashboard/pacientes');
        }}
        onAsignar={confirmarAsignacion}
        isSubmitting={asignar.isPending}
        errorMessage={mensajeDeError(asignar.error)}
      />

      <TurnoConsultorioModal
        key={turnoEditando?.id ?? 'consultorio-turno-vacio'}
        isOpen={Boolean(turnoEditando)}
        onOpenChange={(abierto) => {
          if (!abierto) {
            actualizarConsultorio.reset();
            setTurnoEditando(null);
          }
        }}
        turno={turnoEditando}
        consultorios={consultorios}
        isSubmitting={actualizarConsultorio.isPending}
        errorMessage={mensajeDeError(actualizarConsultorio.error)}
        onSubmit={guardarConsultorio}
      />

      <TandaResultadoModal
        isOpen={Boolean(resultadoTanda)}
        onOpenChange={(abierto) => {
          if (!abierto) setResultadoTanda(null);
        }}
        resultado={resultadoTanda}
      />

      <Modal
        isOpen={publicacionAbierta}
        onOpenChange={setPublicacionAbierta}
        title="Publicar turnos inactivos"
        description={`Se publicarán ${seleccionadosPublicables.length} turno${
          seleccionadosPublicables.length === 1 ? '' : 's'
        } inactivo${
          seleccionadosPublicables.length === 1 ? '' : 's'
        } seleccionado${
          seleccionadosPublicables.length === 1 ? '' : 's'
        }. Los pacientes podrán solicitarlos.`}
        isLoading={publicar.isPending}
        isError={publicar.isError}
        errorMessage={mensajeDeError(publicar.error)}
        confirmLabel="Publicar"
        onConfirm={confirmarPublicacion}
      >
        <p className="text-sm text-primary-dark/80">
          Solo pasan a <strong>disponible</strong> los turnos que siguen
          inactivos. Los turnos tomados, atendidos, cancelados o dados de baja
          se omiten.
        </p>
      </Modal>

      <Modal
        isOpen={bajaAbierta}
        onOpenChange={setBajaAbierta}
        title="Dar de baja turnos"
        description={`Se darán de baja ${seleccionados.size} turno${
          seleccionados.size === 1 ? '' : 's'
        } seleccionado${seleccionados.size === 1 ? '' : 's'}. Esta acción no se puede deshacer.`}
        isLoading={darDeBaja.isPending}
        isError={darDeBaja.isError}
        errorMessage={mensajeDeError(darDeBaja.error)}
        confirmLabel="Dar de baja"
        confirmVariant="danger-soft"
        onConfirm={confirmarBaja}
      >
        <p className="text-sm text-primary-dark/80">
          Se pueden dar de baja turnos <strong>inactivos</strong>,{' '}
          <strong>disponibles</strong> o <strong>solicitados</strong>. Si algún
          turno cambió de estado, se omitirá y podrás reintentarlo.
        </p>
      </Modal>
    </div>
  );
}
