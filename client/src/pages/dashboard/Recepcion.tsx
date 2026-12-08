import { Button, Input } from '@heroui/react';
import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { SeleccionHospital } from '@/components/hospitales/SeleccionHospital';
import { ToleranciaForm } from '@/components/hospitales/ToleranciaForm';
import { AsignarTurnoModal } from '@/components/recepcion/AsignarTurnoModal';
import { HistorialVisitasModal } from '@/components/recepcion/HistorialVisitasModal';
import { RecepcionTable } from '@/components/recepcion/RecepcionTable';
import { TurnoConsultorioModal } from '@/components/turnos/TurnoConsultorioModal';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import {
  useActualizarConfiguracionHospital,
  useConfiguracionHospital,
} from '@/hooks/useHospitalConfig';
import { useHospitalScope } from '@/hooks/useHospitalScope';
import { useCrearPersona, usePacientes } from '@/hooks/usePacientes';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import {
  useActualizarConsultorio,
  useAsignarTurnoManual,
  useConsultorios,
  useMarcarAusentes,
  useRegistrarEstadoTurno,
  useTurnos,
  useVisitas,
} from '@/hooks/useTurnos';
import { mensajeDeError } from '@/lib/api-errors';
import { hoyGmt3, rangoHorario, superaTolerancia } from '@/lib/turnos';
import type { CrearPersonaRequest } from '@/types/paciente';
import type {
  EstadoTurno,
  ListarTurnosQuery,
  TurnoListado,
} from '@/types/turno';

const OPCIONES_ESTADO: { value: string; label: string }[] = [
  { value: '', label: 'Todos los estados' },
  { value: 'solicitado', label: 'Solicitados' },
  { value: 'en_espera', label: 'En espera' },
  { value: 'en_atencion', label: 'En atención' },
  { value: 'atendido', label: 'Atendidos' },
  { value: 'ausente', label: 'Ausentes' },
  { value: 'disponible', label: 'Disponibles (para asignar)' },
];

type PacienteHistorial = { id: string; nombre: string };

/**
 * Panel de recepción: agenda del día con las acciones operativas (recepcionar y
 * asignar), búsqueda por DNI y acceso al historial de visitas y al comprobante.
 * El inicio y la finalización de la consulta viven en la vista del médico.
 */
export default function Recepcion() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const tienePermiso = useTienePermiso();
  const {
    hospitalId,
    hospitales,
    isPending: cargandoHospitales,
    setHospitalId,
    requiereSeleccion,
    esGlobal,
    puedeCambiarPorContexto,
  } = useHospitalScope();

  const hoy = hoyGmt3();
  const fecha = searchParams.get('fecha') ?? hoy;
  const dni = searchParams.get('dni') ?? '';
  // Sin parámetro se muestran todos los estados. Antes caía en `solicitado`, así
  // que elegir «Todos» borraba el parámetro y volvía al mismo filtro.
  const estadoFiltro = (searchParams.get('estado') ?? '') as EstadoTurno | '';

  const dniNumero = /^\d+$/.test(dni.trim()) ? Number(dni.trim()) : undefined;

  // Se recalcula en cada render (y en cada refetch) para reevaluar la
  // tolerancia y el aviso de ausencias.
  const ahora = new Date();

  const query = useMemo<ListarTurnosQuery>(
    () => ({
      hospitalId,
      fechaDesde: fecha,
      fechaHasta: fecha,
      ...(estadoFiltro ? { estado: estadoFiltro } : {}),
      ...(dniNumero !== undefined ? { numeroDocumento: dniNumero } : {}),
      porPagina: 100,
    }),
    [hospitalId, fecha, estadoFiltro, dniNumero],
  );

  const puedeRecepcionar = tienePermiso('turnos.recepcionar');
  const puedeAsignar = tienePermiso('turnos.asignar');
  const puedeVerTurnosRecepcion = puedeRecepcionar || puedeAsignar;
  const puedeConfigurarHospital =
    tienePermiso('hospitales.configurar') && Boolean(hospitalId);
  const { data, isPending, isError, refetch } = useTurnos(query, {
    enabled: Boolean(hospitalId) && puedeVerTurnosRecepcion,
  });

  // Consulta aparte del filtro visible: el control de ausencias tiene que
  // contar todos los `solicitado` del día, aunque la tabla esté filtrada por
  // otro estado.
  const solicitadosQuery = useTurnos(
    {
      hospitalId,
      fechaDesde: fecha,
      fechaHasta: fecha,
      estado: 'solicitado',
      porPagina: 100,
    },
    {
      enabled: Boolean(hospitalId) && puedeRecepcionar,
      refetchInterval: 60_000,
    },
  );

  // Misma regla que aplica el server: sigue `solicitado` y ya pasó el inicio
  // más la tolerancia configurada en el hospital.
  const turnosVencidos = solicitadosQuery.data.filas.filter((turno) =>
    superaTolerancia(
      turno.fecha,
      turno.horaInicio,
      turno.minutosTolerancia,
      ahora,
    ),
  );

  const configHospital = useConfiguracionHospital(
    puedeConfigurarHospital ? hospitalId : null,
  );
  const mutacionConfig = useActualizarConfiguracionHospital();

  const registrarEstado = useRegistrarEstadoTurno();
  const asignar = useAsignarTurnoManual();
  const crearPersona = useCrearPersona();
  const actualizarConsultorio = useActualizarConsultorio();
  const marcarAusentes = useMarcarAusentes();
  const { consultorios } = useConsultorios(hospitalId, {
    enabled: puedeVerTurnosRecepcion,
  });

  const [turnoAsignando, setTurnoAsignando] = useState<TurnoListado | null>(
    null,
  );
  const [turnoConfirmando, setTurnoConfirmando] = useState<TurnoListado | null>(
    null,
  );
  const [turnoRecepcionando, setTurnoRecepcionando] =
    useState<TurnoListado | null>(null);
  const [busquedaPaciente, setBusquedaPaciente] = useState('');
  const [pacienteHistorial, setPacienteHistorial] =
    useState<PacienteHistorial | null>(null);
  const [confirmandoAusencias, setConfirmandoAusencias] = useState(false);

  const pacientesQuery = usePacientes(
    { search: busquedaPaciente.trim() || undefined, pagina: 1, porPagina: 20 },
    {
      enabled: Boolean(turnoAsignando) && busquedaPaciente.trim().length >= 2,
    },
  );

  const visitasQuery = useVisitas(
    { idPaciente: pacienteHistorial?.id, limite: 50 },
    { enabled: Boolean(pacienteHistorial) },
  );

  function setParam(nombre: string, valor: string) {
    const next = new URLSearchParams(searchParams);
    if (valor) next.set(nombre, valor);
    else next.delete(nombre);
    setSearchParams(next, { replace: true });
  }

  function cambiarHospital(id: string) {
    setHospitalId(id);
  }

  async function guardarTolerancia(minutosTolerancia: number) {
    if (!hospitalId) return;
    try {
      await mutacionConfig.mutateAsync({
        idHospital: hospitalId,
        minutosTolerancia,
      });
    } catch {
      // El error ya quedó en la mutación: se muestra en el toast y el form.
    }
  }

  async function confirmarAusencias() {
    try {
      await marcarAusentes.mutateAsync({ hospitalId, fecha });
      setConfirmandoAusencias(false);
    } catch {
      // El toast de la mutación informa el error; el modal queda abierto.
    }
  }

  /**
   * Recepcionar siempre pide una confirmación explícita. Si el turno no tiene
   * consultorio, después del doble check se abre el selector y la recepción
   * recién ocurre al asignarlo.
   */
  function recepcionar(turno: TurnoListado) {
    registrarEstado.reset();
    setTurnoConfirmando(turno);
  }

  function confirmarRecepcion() {
    if (!turnoConfirmando) return;

    if (!turnoConfirmando.idConsultorio) {
      actualizarConsultorio.reset();
      registrarEstado.reset();
      setTurnoRecepcionando(turnoConfirmando);
      setTurnoConfirmando(null);
      return;
    }

    registrarEstado.mutate(
      {
        id: turnoConfirmando.id,
        payload: {
          hospitalId,
          estado: 'en_espera',
          idPaciente: turnoConfirmando.idPaciente,
        },
      },
      { onSuccess: () => setTurnoConfirmando(null) },
    );
  }

  async function asignarYRecepcionar(idConsultorio: string | null) {
    if (!turnoRecepcionando || !idConsultorio) return;

    try {
      await actualizarConsultorio.mutateAsync({
        id: turnoRecepcionando.id,
        payload: { hospitalId, idConsultorio },
      });
      await registrarEstado.mutateAsync({
        id: turnoRecepcionando.id,
        payload: {
          hospitalId,
          estado: 'en_espera',
          idPaciente: turnoRecepcionando.idPaciente,
        },
      });
      setTurnoRecepcionando(null);
    } catch {
      // Los toasts muestran el error y el modal queda abierto para reintentar.
    }
  }

  function abrirAsignacion(turno: TurnoListado) {
    asignar.reset();
    crearPersona.reset();
    setBusquedaPaciente('');
    setTurnoAsignando(turno);
  }

  function confirmarAsignacion(idPaciente: string) {
    if (!turnoAsignando) return;
    asignar.mutate(
      { hospitalId, idTurno: turnoAsignando.id, idPaciente },
      { onSuccess: () => setTurnoAsignando(null) },
    );
  }

  async function crearYAsignar(
    payload: CrearPersonaRequest,
  ): Promise<{ idPersona: string } | null> {
    try {
      return await crearPersona.mutateAsync(payload);
    } catch {
      return null;
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Recepción</h1>
          <p className="text-sm text-primary-dark/60">
            Recepcioná a los pacientes del día, asigná turnos libres y consultá
            su historial de visitas.
          </p>
        </div>
        <HospitalScopeSelect
          hospitales={hospitales}
          value={hospitalId}
          onChange={cambiarHospital}
          isLoading={cargandoHospitales}
          esGlobal={esGlobal}
          puedeCambiarPorContexto={puedeCambiarPorContexto}
          className="w-full sm:w-72"
        />
      </header>

      {requiereSeleccion ? (
        <SeleccionHospital
          hospitales={hospitales}
          isLoading={cargandoHospitales}
          onSelect={(id) => setHospitalId(id)}
          titulo="Elegí un hospital para ver la recepción"
        />
      ) : !hospitalId ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-sm text-primary-dark/60">
          {cargandoHospitales
            ? 'Cargando hospitales...'
            : 'No hay un hospital disponible para esta sección.'}
        </p>
      ) : !puedeVerTurnosRecepcion ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-sm text-primary-dark/60">
          Tu rol actual no tiene permiso para ver la recepción de turnos.
        </p>
      ) : (
        <>
          <section className="space-y-3 rounded-xl border border-border bg-pure-white p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <FormField name="fecha" label="Fecha">
                <Input
                  type="date"
                  value={fecha}
                  onChange={(evento) => setParam('fecha', evento.target.value)}
                />
              </FormField>

              <div className="flex flex-col">
                <span className="mb-1 block text-sm font-medium">
                  Buscar por DNI
                </span>
                <SearchField
                  value={dni}
                  onChange={(valor) => setParam('dni', valor)}
                  placeholder="DNI del paciente..."
                />
              </div>

              <Select
                name="estado"
                label="Estado"
                value={estadoFiltro}
                onChange={(valor) => setParam('estado', valor)}
                options={OPCIONES_ESTADO}
              />

              {puedeConfigurarHospital ? (
                <ToleranciaForm
                  hospitalId={hospitalId}
                  valorActual={
                    configHospital.configuracion?.minutosTolerancia ?? null
                  }
                  isLoading={configHospital.isPending}
                  isSubmitting={mutacionConfig.isPending}
                  errorMessage={
                    mutacionConfig.error
                      ? mensajeDeError(mutacionConfig.error)
                      : undefined
                  }
                  onGuardar={(valor) => void guardarTolerancia(valor)}
                />
              ) : null}
            </div>
          </section>

          {puedeRecepcionar && turnosVencidos.length > 0 ? (
            <section className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 text-sm text-amber-900">
                <p className="font-medium">
                  Hay {turnosVencidos.length} turno
                  {turnosVencidos.length === 1 ? '' : 's'} solicitado
                  {turnosVencidos.length === 1 ? '' : 's'} fuera de tolerancia.
                </p>
                <p className="text-amber-800/80">
                  Si los pacientes no se presentaron, marcalos como ausentes
                  para cerrar el turno y reflejar el ausentismo.
                </p>
              </div>
              <Button
                variant="secondary"
                onPress={() => {
                  marcarAusentes.reset();
                  setConfirmandoAusencias(true);
                }}
              >
                Marcar ausentes
              </Button>
            </section>
          ) : null}

          <RecepcionTable
            turnos={data.filas}
            isLoading={isPending}
            isError={isError}
            onRetry={() => void refetch()}
            ahora={ahora}
            puedeRecepcionar={puedeRecepcionar}
            puedeAsignar={puedeAsignar}
            onRecepcionar={recepcionar}
            onAsignar={abrirAsignacion}
            onVerComprobante={(turno) =>
              navigate(
                `/dashboard/turnos/${turno.id}/comprobante?hospitalId=${hospitalId}`,
              )
            }
            onVerHistorial={(turno) =>
              setPacienteHistorial({
                id: turno.idPaciente as string,
                nombre:
                  `${turno.pacienteApellido ?? ''}, ${turno.pacienteNombre ?? ''}`.trim(),
              })
            }
          />

          {data.total > data.filas.length ? (
            <p className="text-sm text-primary-dark/60">
              Mostrando los primeros {data.filas.length} de {data.total} turnos.
              Acotá la búsqueda para verlos todos.
            </p>
          ) : null}
        </>
      )}

      <AsignarTurnoModal
        isOpen={Boolean(turnoAsignando)}
        onOpenChange={(abierto) => {
          if (!abierto) setTurnoAsignando(null);
        }}
        turno={turnoAsignando}
        busqueda={busquedaPaciente}
        onBuscar={setBusquedaPaciente}
        pacientes={pacientesQuery.data.filas}
        buscandoPacientes={pacientesQuery.isPending}
        onCrearPersona={crearYAsignar}
        onAsignar={confirmarAsignacion}
        isSubmitting={asignar.isPending || crearPersona.isPending}
        errorMessage={
          mensajeDeError(asignar.error) ?? mensajeDeError(crearPersona.error)
        }
      />

      <Modal
        isOpen={Boolean(turnoConfirmando)}
        onOpenChange={(abierto) => {
          if (!abierto) setTurnoConfirmando(null);
        }}
        title="Recepcionar paciente"
        description="Se marcará el turno como «en espera» para que el médico lo vea en la sala de espera."
        isLoading={registrarEstado.isPending}
        isError={registrarEstado.isError}
        errorMessage={mensajeDeError(registrarEstado.error)}
        confirmLabel="Recepcionar"
        onConfirm={confirmarRecepcion}
      >
        {turnoConfirmando ? (
          <p className="text-sm text-primary-dark/80">
            Vas a recepcionar a{' '}
            <strong>
              {turnoConfirmando.pacienteApellido},{' '}
              {turnoConfirmando.pacienteNombre}
            </strong>{' '}
            para el turno de las{' '}
            {rangoHorario(
              turnoConfirmando.horaInicio,
              turnoConfirmando.horaFin,
            )}
            .
            {turnoConfirmando.idConsultorio
              ? null
              : ' Como no tiene consultorio, primero vas a elegirlo.'}
          </p>
        ) : null}
      </Modal>

      <TurnoConsultorioModal
        key={turnoRecepcionando?.id ?? 'sin-turno'}
        isOpen={Boolean(turnoRecepcionando)}
        onOpenChange={(abierto) => {
          if (!abierto) {
            actualizarConsultorio.reset();
            registrarEstado.reset();
            setTurnoRecepcionando(null);
          }
        }}
        turno={turnoRecepcionando}
        consultorios={consultorios}
        isSubmitting={
          actualizarConsultorio.isPending || registrarEstado.isPending
        }
        errorMessage={
          mensajeDeError(actualizarConsultorio.error) ??
          mensajeDeError(registrarEstado.error)
        }
        titulo="Asigná un consultorio para recepcionar"
        confirmLabel="Asignar y recepcionar"
        permitirSinConsultorio={false}
        onSubmit={(idConsultorio) => void asignarYRecepcionar(idConsultorio)}
      />

      <Modal
        isOpen={confirmandoAusencias}
        onOpenChange={(abierto) => {
          if (!abierto && !marcarAusentes.isPending) {
            setConfirmandoAusencias(false);
          }
        }}
        title="Marcar ausencias"
        description="Solo se cierran los turnos que siguen solicitados y ya superaron la tolerancia de llegada."
        isLoading={marcarAusentes.isPending}
        isError={marcarAusentes.isError}
        errorMessage={mensajeDeError(marcarAusentes.error)}
        confirmLabel="Marcar ausentes"
        confirmVariant="danger-soft"
        onConfirm={() => void confirmarAusencias()}
      >
        <div className="space-y-3 text-sm">
          <p>
            Se van a cerrar <strong>{turnosVencidos.length}</strong> turno
            {turnosVencidos.length === 1 ? '' : 's'} como «Ausente» en la fecha
            elegida.
          </p>
          <ul className="space-y-1 rounded-lg border border-border bg-pure-white p-3 text-primary-dark/80">
            {turnosVencidos.slice(0, 6).map((turno) => (
              <li key={turno.id}>
                <span className="font-medium tabular-nums">
                  {rangoHorario(turno.horaInicio, turno.horaFin)}
                </span>{' '}
                · {turno.pacienteApellido}, {turno.pacienteNombre}
              </li>
            ))}
          </ul>
          {turnosVencidos.length > 6 ? (
            <p className="text-primary-dark/60">
              y {turnosVencidos.length - 6} turno
              {turnosVencidos.length - 6 === 1 ? '' : 's'} más.
            </p>
          ) : null}
        </div>
      </Modal>

      <HistorialVisitasModal
        isOpen={Boolean(pacienteHistorial)}
        onOpenChange={(abierto) => {
          if (!abierto) setPacienteHistorial(null);
        }}
        pacienteNombre={pacienteHistorial?.nombre ?? null}
        visitas={visitasQuery.visitas}
        isLoading={visitasQuery.isPending}
        isError={visitasQuery.isError}
        onRetry={() => void visitasQuery.refetch()}
      />
    </div>
  );
}
