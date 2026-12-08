import { Button, Chip } from '@heroui/react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Pencil,
  Pill,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { AtencionReporte } from '@/components/atencion/AtencionReporte';
import { ResumenClinicoIA } from '@/components/atencion/ResumenClinicoIA';
import { AsyncState } from '@/components/dashboard/AsyncState';
import { HistorialClinico } from '@/components/historial/HistorialClinico';
import { RecetaForm } from '@/components/recetas/RecetaForm';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/context/AuthContext';
import { useVista } from '@/context/VistaContextValue';
import { useBuscarFarmacos } from '@/hooks/useFarmacos';
import { useHistorial } from '@/hooks/useHistorial';
import { usePreferenciaRedaccion } from '@/hooks/usePreferenciaRedaccion';
import { usePreferenciaResumen } from '@/hooks/usePreferenciaResumen';
import { useRedaccionIA } from '@/hooks/useRedaccionIA';
import { useResumenIA } from '@/hooks/useResumenIA';
import { useTieneRolAsignado } from '@/hooks/useTieneRolAsignado';
import { useAlertasReceta, useCrearRecetasLote } from '@/hooks/useRecetas';
import { useRegistrarEstadoTurno, useTurnoDetalle } from '@/hooks/useTurnos';
import { mensajeDeError } from '@/lib/api-errors';
import {
  estiloEstadoTurno,
  etiquetaEstadoTurno,
  rangoHorario,
} from '@/lib/turnos';
import type { CrearRecetaRequest, RecetaLoteItem } from '@/types/receta';

const DIAGNOSTICO_GENERICO = 'Sin diagnóstico';
const OBSERVACION_GENERICA = 'Sin observaciones';

/**
 * Roles con `historial.ver` en el servidor. Solo oculta el bloque: el permiso
 * real y el gate de recepción se validan en el endpoint.
 */
const ROLES_HISTORIAL = new Set([
  'MEDICO',
  'ENFERMERO',
  'HOSPITAL_ADMIN',
  'SUPER_ADMIN',
]);

type RecetaBorrador = RecetaLoteItem & { farmacoNombre: string };

type AtencionBorradorStorage = {
  version: 1;
  idTurno: string;
  diagnostico: string;
  observacion: string;
  sinDiagnostico: boolean;
  sinObservaciones: boolean;
  recetasBorrador: RecetaBorrador[];
  recetasPersistidas: boolean;
  recetasAbiertas: boolean;
};

function atencionBorradorKey(idTurno: string): string {
  return `curita.atencion.borrador.${idTurno}`;
}

function leerBorradorAtencion(idTurno: string): AtencionBorradorStorage | null {
  try {
    const raw = localStorage.getItem(atencionBorradorKey(idTurno));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AtencionBorradorStorage>;
    if (parsed.version !== 1 || parsed.idTurno !== idTurno) return null;
    if (!Array.isArray(parsed.recetasBorrador)) return null;
    return {
      version: 1,
      idTurno,
      diagnostico:
        typeof parsed.diagnostico === 'string' ? parsed.diagnostico : '',
      observacion:
        typeof parsed.observacion === 'string' ? parsed.observacion : '',
      sinDiagnostico: Boolean(parsed.sinDiagnostico),
      sinObservaciones: Boolean(parsed.sinObservaciones),
      recetasBorrador: parsed.recetasBorrador as RecetaBorrador[],
      recetasPersistidas: Boolean(parsed.recetasPersistidas),
      recetasAbiertas: parsed.recetasAbiertas !== false,
    };
  } catch {
    return null;
  }
}

function nombrePaciente(
  paciente: { nombre: string; apellido: string } | null,
): string {
  if (!paciente) return 'Paciente';
  return `${paciente.apellido}, ${paciente.nombre}`.trim();
}

function textoReal(valor: string, generico: string): boolean {
  const limpio = valor.trim();
  return limpio !== '' && limpio !== generico;
}

/**
 * Consulta médica: historial consolidado a la izquierda y registro clínico,
 * recetas y cierre a la derecha. Inicio y finalización se confirman en dos
 * pasos; la finalización vuelve a la sala de espera para seguir con el próximo
 * paciente.
 */
export default function AtencionMedica() {
  const { idTurno } = useParams<{ idTurno: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const { vistaActiva } = useVista();

  const hospitalId =
    searchParams.get('hospitalId') ?? vistaActiva?.idHospital ?? '';
  const detalle = useTurnoDetalle(idTurno ?? null, hospitalId || undefined, {
    refetchInterval: 15_000,
  });
  const estado = detalle.estado;
  const pacienteId = estado?.idPaciente ?? null;
  const historial = useHistorial(
    pacienteId,
    'clinico',
    hospitalId || undefined,
  );
  const paciente = historial.data?.paciente ?? null;

  const registrarEstado = useRegistrarEstadoTurno();
  const crearRecetasLote = useCrearRecetasLote();
  const [busquedaFarmaco, setBusquedaFarmaco] = useState('');
  const [paginaFarmaco, setPaginaFarmaco] = useState(1);
  const [farmacoAlerta, setFarmacoAlerta] = useState('');
  const farmacos = useBuscarFarmacos(busquedaFarmaco, {
    permitirVacio: true,
    pagina: paginaFarmaco,
    porPagina: 5,
  });
  const alertas = useAlertasReceta({
    hospitalId,
    idPaciente: pacienteId ?? '',
    idFarmaco: farmacoAlerta,
  });

  const [diagnostico, setDiagnostico] = useState('');
  const [observacion, setObservacion] = useState('');
  const [sinDiagnostico, setSinDiagnostico] = useState(false);
  const [sinObservaciones, setSinObservaciones] = useState(false);
  const [errorReporte, setErrorReporte] = useState<string | null>(null);

  const [iniciarAbierto, setIniciarAbierto] = useState(false);
  const [confirmoInicio, setConfirmoInicio] = useState(false);
  const [finalizarAbierto, setFinalizarAbierto] = useState(false);
  const [confirmoFinalizacion, setConfirmoFinalizacion] = useState(false);
  const [recetaAbierta, setRecetaAbierta] = useState(false);
  const [recetaKey, setRecetaKey] = useState(0);
  const [recetasBorrador, setRecetasBorrador] = useState<RecetaBorrador[]>([]);
  const [recetasPersistidas, setRecetasPersistidas] = useState(false);
  const [recetasAbiertas, setRecetasAbiertas] = useState(true);
  const [editandoRecetaIndice, setEditandoRecetaIndice] = useState<
    number | null
  >(null);
  const [borradorHidratado, setBorradorHidratado] = useState<string | null>(
    null,
  );

  const enAtencion = estado?.estado === 'en_atencion';
  const enEspera = estado?.estado === 'en_espera';
  const atendido = estado?.estado === 'atendido';

  const { habilitado: redaccionHabilitada } = usePreferenciaRedaccion();
  const tieneRolMedico = useTieneRolAsignado('MEDICO');
  const redaccionIAHabilitada =
    redaccionHabilitada && enAtencion && tieneRolMedico;
  const redaccion = useRedaccionIA(redaccionIAHabilitada);
  const { limpiar: limpiarRedaccion } = redaccion;

  const { habilitado: resumenPreferencia } = usePreferenciaResumen();
  const puedeVerHistorial = Boolean(
    session?.roles.some((rol) => ROLES_HISTORIAL.has(rol.nombre)),
  );
  const resumenIAHabilitado = resumenPreferencia && puedeVerHistorial;
  const resumen = useResumenIA(resumenIAHabilitado, pacienteId);
  const { limpiar: limpiarResumen } = resumen;

  useEffect(() => {
    if (!idTurno) return;
    const guardado = leerBorradorAtencion(idTurno);
    if (guardado) {
      // Hidratación única desde `localStorage` al entrar al turno.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDiagnostico(guardado.diagnostico);
      setObservacion(guardado.observacion);
      setSinDiagnostico(guardado.sinDiagnostico);
      setSinObservaciones(guardado.sinObservaciones);
      setRecetasBorrador(guardado.recetasBorrador);
      setRecetasPersistidas(guardado.recetasPersistidas);
      setRecetasAbiertas(guardado.recetasAbiertas);
    } else {
      setDiagnostico('');
      setObservacion('');
      setSinDiagnostico(false);
      setSinObservaciones(false);
      setRecetasBorrador([]);
      setRecetasPersistidas(false);
      setRecetasAbiertas(true);
    }
    setEditandoRecetaIndice(null);
    setErrorReporte(null);
    setBorradorHidratado(idTurno);
    limpiarRedaccion();
    limpiarResumen();
  }, [idTurno, limpiarRedaccion, limpiarResumen]);

  useEffect(() => {
    if (!idTurno || borradorHidratado !== idTurno) return;
    const estadoActual = estado?.estado;
    if (
      estadoActual &&
      estadoActual !== 'en_atencion' &&
      estadoActual !== 'en_espera'
    ) {
      localStorage.removeItem(atencionBorradorKey(idTurno));
      return;
    }
    const payload: AtencionBorradorStorage = {
      version: 1,
      idTurno,
      diagnostico,
      observacion,
      sinDiagnostico,
      sinObservaciones,
      recetasBorrador,
      recetasPersistidas,
      recetasAbiertas,
    };
    try {
      localStorage.setItem(
        atencionBorradorKey(idTurno),
        JSON.stringify(payload),
      );
    } catch {
      // El borrador local es best-effort; no bloquea la atención.
    }
  }, [
    idTurno,
    borradorHidratado,
    estado?.estado,
    diagnostico,
    observacion,
    sinDiagnostico,
    sinObservaciones,
    recetasBorrador,
    recetasPersistidas,
    recetasAbiertas,
  ]);

  function cambiarSinDiagnostico(valor: boolean) {
    setSinDiagnostico(valor);
    setDiagnostico(valor ? DIAGNOSTICO_GENERICO : '');
    setErrorReporte(null);
  }

  function cambiarSinObservaciones(valor: boolean) {
    setSinObservaciones(valor);
    setObservacion(valor ? OBSERVACION_GENERICA : '');
    setErrorReporte(null);
    redaccion.limpiar();
  }

  async function confirmarInicio() {
    if (!idTurno) return;
    try {
      await registrarEstado.mutateAsync({
        id: idTurno,
        payload: { hospitalId, estado: 'en_atencion' },
      });
      setIniciarAbierto(false);
      setConfirmoInicio(false);
    } catch {
      // El toast de la mutación ya informa el error.
    }
  }

  function prepararReporteParaFinalizar(): {
    diagnostico: string;
    observacion: string;
  } | null {
    let diag = diagnostico.trim();
    let obs = observacion.trim();
    let sinDiag = sinDiagnostico;
    let sinObs = sinObservaciones;

    const diagReal = textoReal(diag, DIAGNOSTICO_GENERICO) && !sinDiag;
    const obsReal = textoReal(obs, OBSERVACION_GENERICA) && !sinObs;

    if (!diagReal && !obsReal) {
      // Ambos vacíos/genéricos: bloquear.
      setErrorReporte(
        'Completá un diagnóstico u observaciones reales, o completá uno y el otro se marcará como “Sin…”.',
      );
      return null;
    }

    // Si uno es real y el otro no, auto-marcar el vacío como "sin".
    if (diagReal && !obsReal) {
      sinObs = true;
      obs = OBSERVACION_GENERICA;
      setSinObservaciones(true);
      setObservacion(OBSERVACION_GENERICA);
    } else if (!diagReal && obsReal) {
      sinDiag = true;
      diag = DIAGNOSTICO_GENERICO;
      setSinDiagnostico(true);
      setDiagnostico(DIAGNOSTICO_GENERICO);
    }

    // Nunca ambos marcados como sin/conflictivos si llegamos acá.
    if (sinDiag && sinObs) {
      setErrorReporte(
        'Completá un diagnóstico u observaciones reales, o completá uno y el otro se marcará como “Sin…”.',
      );
      return null;
    }

    return { diagnostico: diag, observacion: obs };
  }

  function abrirFinalizacion() {
    const reporte = prepararReporteParaFinalizar();
    if (!reporte) return;

    setErrorReporte(null);
    registrarEstado.reset();
    crearRecetasLote.reset();
    setConfirmoFinalizacion(false);
    setFinalizarAbierto(true);
  }

  async function confirmarFinalizacion() {
    if (!idTurno || !pacienteId) return;
    const reporte = prepararReporteParaFinalizar();
    if (!reporte) {
      setFinalizarAbierto(false);
      return;
    }

    try {
      // 1) Emitir recetas en lote una sola vez (antes de cerrar el turno).
      if (recetasBorrador.length > 0 && !recetasPersistidas) {
        await crearRecetasLote.mutateAsync({
          hospitalId,
          idPaciente: pacienteId,
          recetas: recetasBorrador.map(
            ({ farmacoNombre: _nombre, ...item }) => item,
          ),
        });
        // Borrador limpiado al crear el lote; si la finalización falla después,
        // no se debe reintentar el lote.
        setRecetasBorrador([]);
        setRecetasPersistidas(true);
      }

      // 2) Cerrar el turno/visita.
      await registrarEstado.mutateAsync({
        id: idTurno,
        payload: {
          hospitalId,
          estado: 'atendido',
          diagnostico: reporte.diagnostico.trim() || null,
          observacion: reporte.observacion.trim() || null,
        },
      });
      setFinalizarAbierto(false);
      setConfirmoFinalizacion(false);
      localStorage.removeItem(atencionBorradorKey(idTurno));
      navigate(`/dashboard/sala-espera?hospitalId=${hospitalId}`);
    } catch {
      // El modal queda abierto para reintentar; el toast explica el error.
      // Si el lote ya se creó, `recetasPersistidas` evita duplicados.
    }
  }

  function abrirReceta(indice: number | null = null) {
    if (indice !== null) {
      const borrador = recetasBorrador[indice];
      setEditandoRecetaIndice(indice);
      setBusquedaFarmaco(borrador.farmacoNombre);
      setFarmacoAlerta(borrador.idFarmaco);
    } else {
      setEditandoRecetaIndice(null);
      setBusquedaFarmaco('');
      setFarmacoAlerta('');
    }
    setRecetaAbierta(true);
  }

  function guardarRecetaBorrador(payload: CrearRecetaRequest) {
    const nombre =
      farmacos.farmacos.find((farmaco) => farmaco.id === payload.idFarmaco)
        ?.nombreComercial ?? 'Fármaco';
    const item: RecetaBorrador = {
      idFarmaco: payload.idFarmaco,
      unidades: payload.unidades ?? null,
      dosis: payload.dosis ?? null,
      descripcion: payload.descripcion ?? null,
      fechaVencimiento: payload.fechaVencimiento ?? null,
      farmacoNombre: nombre,
    };
    setRecetasBorrador((previas) => {
      if (editandoRecetaIndice === null) return [...previas, item];
      return previas.map((previa, i) =>
        i === editandoRecetaIndice ? item : previa,
      );
    });
    setRecetaAbierta(false);
    setEditandoRecetaIndice(null);
    setRecetaKey((clave) => clave + 1);
    setBusquedaFarmaco('');
    setFarmacoAlerta('');
  }

  function quitarRecetaBorrador(indice: number) {
    setRecetasBorrador((previas) => previas.filter((_, i) => i !== indice));
  }

  if (detalle.isPending) {
    return (
      <AsyncState isLoading isError={false}>
        <div />
      </AsyncState>
    );
  }

  if (detalle.isError || !detalle.turno) {
    return (
      <div className="space-y-4">
        <Button
          variant="ghost"
          onPress={() => navigate('/dashboard/sala-espera')}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a la sala de espera
        </Button>
        <AsyncState
          isLoading={false}
          isError
          errorMessage={
            mensajeDeError(detalle.error) ?? 'No se pudo cargar la atención.'
          }
          onRetry={() => void detalle.refetch()}
        >
          <div />
        </AsyncState>
      </div>
    );
  }

  const turno = detalle.turno;

  return (
    <div className="space-y-4 xl:flex xl:h-full xl:min-h-0 xl:flex-col xl:gap-4 xl:space-y-0">
      <header className="space-y-1 xl:shrink-0">
        <Button
          variant="ghost"
          size="sm"
          onPress={() => navigate('/dashboard/sala-espera')}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a la sala de espera
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Atención médica</h1>
            <p className="text-sm text-primary-dark/60">
              {nombrePaciente(paciente)} ·{' '}
              {rangoHorario(turno.horaInicio, turno.horaFin)} ·{' '}
              {turno.especialidadNombre}
              {turno.consultorioNumero
                ? ` · Consultorio ${turno.consultorioNumero}`
                : ''}
            </p>
          </div>
          <Chip size="sm" className={estiloEstadoTurno(estado?.estado ?? null)}>
            {etiquetaEstadoTurno(estado?.estado ?? null)}
          </Chip>
        </div>
      </header>

      <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
        <section className="min-w-0 xl:min-h-0 xl:overflow-y-auto xl:overscroll-contain xl:pr-2 xl:pb-2">
          <AsyncState
            isLoading={historial.isPending}
            isError={historial.isError}
            errorMessage={
              mensajeDeError(historial.error) ??
              'No se pudo cargar el historial clínico del paciente.'
            }
            onRetry={() => void historial.refetch()}
          >
            {historial.data ? (
              <div className="space-y-4">
                {resumenIAHabilitado ? (
                  <ResumenClinicoIA
                    categorias={resumen.categorias}
                    error={resumen.error}
                    sinModelo={resumen.sinModelo}
                    isLoading={resumen.isLoading}
                    onGenerar={() => resumen.generar(hospitalId || undefined)}
                    onDescartar={resumen.limpiar}
                  />
                ) : null}
                <HistorialClinico
                  historial={historial.data}
                  alcance="clinico"
                  titulo="Historial clínico"
                  bloquesStorageKey="curita.atencion.historial.bloques"
                />
              </div>
            ) : null}
          </AsyncState>
        </section>

        <aside className="space-y-4 xl:min-h-0 xl:overflow-y-auto xl:overscroll-contain xl:pr-1">
          {enEspera ? (
            <section className="space-y-3 rounded-xl border border-border bg-pure-white p-4">
              <div className="flex items-center gap-2">
                <Stethoscope
                  className="size-5 text-primary-dark"
                  aria-hidden="true"
                />
                <h2 className="text-lg font-semibold">Paciente en espera</h2>
              </div>
              <p className="text-sm text-primary-dark/60">
                Revisá el historial y, cuando estés listo, iniciá la atención.
                El turno quedará marcado como “En atención” en tiempo real.
              </p>
              <Button
                variant="primary"
                onPress={() => {
                  registrarEstado.reset();
                  setConfirmoInicio(false);
                  setIniciarAbierto(true);
                }}
              >
                <Stethoscope className="size-4" aria-hidden="true" />
                Iniciar atención
              </Button>
            </section>
          ) : null}

          {enAtencion ? (
            <section className="space-y-4 rounded-xl border border-border bg-pure-white p-4">
              <div>
                <h2 className="text-lg font-semibold">
                  Registro de la consulta
                </h2>
                <p className="text-sm text-primary-dark/60">
                  Cargá el diagnóstico y las observaciones. Para cerrar la
                  atención tenés que confirmar el reporte.
                </p>
              </div>

              <AtencionReporte
                diagnostico={diagnostico}
                observacion={observacion}
                sinDiagnostico={sinDiagnostico}
                sinObservaciones={sinObservaciones}
                onDiagnosticoChange={(valor) => {
                  setDiagnostico(valor);
                  setErrorReporte(null);
                }}
                onObservacionChange={(valor) => {
                  setObservacion(valor);
                  setErrorReporte(null);
                  redaccion.limpiar();
                }}
                onSinDiagnosticoChange={cambiarSinDiagnostico}
                onSinObservacionesChange={cambiarSinObservaciones}
                errorMessage={errorReporte ?? undefined}
                redaccionHabilitada={redaccionIAHabilitada}
                propuestaRedaccion={redaccion.propuesta}
                errorRedaccion={redaccion.error}
                isRedactando={redaccion.isLoading}
                onRedactar={() => redaccion.redactar(observacion)}
                onAplicarPropuesta={(propuesta) => {
                  setObservacion(propuesta);
                  setSinObservaciones(false);
                  setErrorReporte(null);
                  redaccion.limpiar();
                }}
                onDescartarPropuesta={redaccion.limpiar}
              />

              <div className="space-y-2 border-t border-border pt-4">
                <details
                  open={recetasAbiertas}
                  onToggle={(e) =>
                    setRecetasAbiertas(
                      (e.currentTarget as HTMLDetailsElement).open,
                    )
                  }
                  className="rounded-md"
                >
                  <summary className="flex cursor-pointer items-center gap-2 font-semibold">
                    <ChevronDown
                      className={`size-4 transition-transform ${recetasAbiertas ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                    <Pill className="size-4" aria-hidden="true" />
                    Recetas de esta consulta ({recetasBorrador.length}
                    {recetasPersistidas ? ', emitidas' : ''})
                  </summary>
                  <div className="mt-2 space-y-2">
                    <p className="text-sm text-primary-dark/60">
                      Agregá las recetas como borradores. Se emitirán todas
                      juntas al finalizar la atención.
                    </p>
                    {recetasPersistidas ? (
                      <p className="text-sm text-emerald-700">
                        Las recetas ya fueron emitidas correctamente. Si la
                        finalización falla, podés reintentar sin duplicarlas.
                      </p>
                    ) : null}
                    {recetasBorrador.length > 0 ? (
                      <ul className="space-y-2 text-sm">
                        {recetasBorrador.map((receta, indice) => (
                          <li
                            key={`${receta.idFarmaco}-${indice}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
                          >
                            <span>
                              <span className="font-medium">
                                {receta.farmacoNombre}
                              </span>
                              {receta.unidades != null
                                ? ` · ${receta.unidades} u.`
                                : ''}
                              {receta.dosis ? ` · ${receta.dosis}` : ''}
                            </span>
                            {!recetasPersistidas ? (
                              <span className="flex items-center gap-1">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onPress={() => abrirReceta(indice)}
                                  aria-label={`Editar receta ${receta.farmacoNombre}`}
                                >
                                  <Pencil
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                  Editar
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-700"
                                  onPress={() => quitarRecetaBorrador(indice)}
                                  aria-label={`Quitar receta ${receta.farmacoNombre}`}
                                >
                                  <Trash2
                                    className="size-3.5"
                                    aria-hidden="true"
                                  />
                                  Quitar
                                </Button>
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-primary-dark/60">
                        No hay recetas en borrador.
                      </p>
                    )}
                  </div>
                </details>
                <Button
                  variant="secondary"
                  onPress={() => abrirReceta(null)}
                  isDisabled={recetasPersistidas}
                >
                  <Pill className="size-4" aria-hidden="true" />
                  Agregar receta a la consulta
                </Button>
              </div>

              <div className="border-t border-border pt-4">
                <Button
                  variant="primary"
                  onPress={abrirFinalizacion}
                  isDisabled={
                    registrarEstado.isPending || crearRecetasLote.isPending
                  }
                >
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  Finalizar atención
                </Button>
              </div>
            </section>
          ) : null}

          {atendido ? (
            <section className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-5" aria-hidden="true" />
                <h2 className="text-lg font-semibold">Atención finalizada</h2>
              </div>
              <p className="text-sm">
                La visita quedó registrada en el historial clínico del paciente.
              </p>
              <Button
                variant="primary"
                onPress={() =>
                  navigate(`/dashboard/sala-espera?hospitalId=${hospitalId}`)
                }
              >
                Volver a la sala de espera
              </Button>
            </section>
          ) : null}

          {!enEspera && !enAtencion && !atendido ? (
            <section className="rounded-xl border border-border bg-pure-white p-4 text-sm text-primary-dark/60">
              Este turno no está habilitado para iniciar una atención.
            </section>
          ) : null}
        </aside>
      </div>

      <Modal
        isOpen={iniciarAbierto}
        onOpenChange={(abierto) => {
          if (!abierto && !registrarEstado.isPending) setIniciarAbierto(false);
        }}
        title="Confirmar inicio de atención"
        description="Vas a marcar el turno como “En atención” y comenzar la consulta."
        onConfirm={() => void confirmarInicio()}
        confirmLabel="Sí, iniciar atención"
        confirmDisabled={!confirmoInicio}
        isLoading={registrarEstado.isPending}
        isError={Boolean(registrarEstado.error)}
        errorMessage={mensajeDeError(registrarEstado.error)}
      >
        <div className="space-y-3 text-sm">
          <p>
            <span className="font-medium">Paciente:</span>{' '}
            {nombrePaciente(paciente)}
          </p>
          <label className="flex items-start gap-2 rounded-lg border border-border p-3">
            <input
              type="checkbox"
              checked={confirmoInicio}
              onChange={(evento) => setConfirmoInicio(evento.target.checked)}
              className="mt-0.5 size-4 accent-primary-dark"
            />
            <span>
              Confirmo que el paciente está presente y que voy a iniciar su
              atención.
            </span>
          </label>
        </div>
      </Modal>

      <Modal
        isOpen={finalizarAbierto}
        onOpenChange={(abierto) => {
          if (
            !abierto &&
            !registrarEstado.isPending &&
            !crearRecetasLote.isPending
          ) {
            setFinalizarAbierto(false);
          }
        }}
        title="Confirmar finalización de la atención"
        description="Las recetas en borrador se emitirán en lote y luego se registrará la visita. Después volverás a la sala de espera."
        onConfirm={() => void confirmarFinalizacion()}
        confirmLabel="Sí, finalizar atención"
        confirmDisabled={!confirmoFinalizacion}
        isLoading={registrarEstado.isPending || crearRecetasLote.isPending}
      >
        <div className="space-y-3 text-sm">
          <p>
            <span className="font-medium">Paciente:</span>{' '}
            {nombrePaciente(paciente)}
          </p>
          <div className="rounded-lg border border-border bg-pale-grey/30 p-3">
            <p>
              <span className="font-medium">Diagnóstico:</span>{' '}
              {diagnostico.trim() || DIAGNOSTICO_GENERICO}
            </p>
            <p className="mt-2 whitespace-pre-wrap">
              <span className="font-medium">Observaciones:</span>{' '}
              {observacion.trim() || OBSERVACION_GENERICA}
            </p>
          </div>
          {recetasBorrador.length > 0 && !recetasPersistidas ? (
            <p className="text-primary-dark/70">
              Se emitirán{' '}
              <span className="font-medium">{recetasBorrador.length}</span>{' '}
              receta{recetasBorrador.length === 1 ? '' : 's'} en un solo lote.
            </p>
          ) : recetasPersistidas ? (
            <p className="text-emerald-700">
              Las recetas ya fueron emitidas. Solo falta cerrar la atención.
            </p>
          ) : null}
          <label className="flex items-start gap-2 rounded-lg border border-border p-3">
            <input
              type="checkbox"
              checked={confirmoFinalizacion}
              onChange={(evento) =>
                setConfirmoFinalizacion(evento.target.checked)
              }
              className="mt-0.5 size-4 accent-primary-dark"
            />
            <span>
              Confirmo que revisé el reporte y que la atención puede cerrarse.
            </span>
          </label>
          {crearRecetasLote.isError ? (
            <p role="alert" className="text-red-600">
              {mensajeDeError(crearRecetasLote.error)}
            </p>
          ) : null}
          {registrarEstado.isError ? (
            <p role="alert" className="text-red-600">
              {mensajeDeError(registrarEstado.error)}
            </p>
          ) : null}
        </div>
      </Modal>

      {paciente && session?.persona?.id ? (
        <RecetaForm
          key={`${recetaKey}-${editandoRecetaIndice ?? 'nueva'}`}
          isOpen={recetaAbierta}
          onOpenChange={(abierto) => {
            setRecetaAbierta(abierto);
            if (!abierto) {
              setBusquedaFarmaco('');
              setFarmacoAlerta('');
              setEditandoRecetaIndice(null);
            }
          }}
          modo={editandoRecetaIndice !== null ? 'editar' : 'crear'}
          receta={
            editandoRecetaIndice !== null
              ? {
                  idFarmaco: recetasBorrador[editandoRecetaIndice].idFarmaco,
                  unidades:
                    recetasBorrador[editandoRecetaIndice].unidades ?? null,
                  dosis: recetasBorrador[editandoRecetaIndice].dosis ?? null,
                  descripcion:
                    recetasBorrador[editandoRecetaIndice].descripcion ?? null,
                  fechaVencimiento:
                    recetasBorrador[editandoRecetaIndice].fechaVencimiento ??
                    null,
                }
              : null
          }
          titulo={
            editandoRecetaIndice !== null
              ? 'Editar receta de la consulta'
              : 'Agregar receta a la consulta'
          }
          descripcion={
            editandoRecetaIndice !== null
              ? 'Actualizá los datos del borrador. Se emitirá al finalizar la atención.'
              : 'La receta se guardará como borrador y se emitirá al finalizar la atención.'
          }
          confirmLabel={
            editandoRecetaIndice !== null
              ? 'Guardar cambios'
              : 'Agregar a la consulta'
          }
          paciente={paciente}
          idPersonaMedico={session.persona.id}
          hospitalId={hospitalId}
          farmacos={farmacos.farmacos}
          busqueda={busquedaFarmaco}
          onBusqueda={(v) => {
            setBusquedaFarmaco(v);
            setPaginaFarmaco(1);
          }}
          paginaFarmacos={paginaFarmaco}
          totalPaginasFarmacos={farmacos.totalPaginas}
          onPaginaFarmacos={setPaginaFarmaco}
          isLoadingFarmacos={farmacos.isPending}
          isSubmitting={false}
          alertas={alertas.alertas}
          isLoadingAlertas={alertas.isPending}
          isErrorAlertas={alertas.isError}
          onFarmacoChange={setFarmacoAlerta}
          onSubmit={(payload) => guardarRecetaBorrador(payload)}
          onSubmitEdicion={(payload) =>
            guardarRecetaBorrador({
              hospitalId: payload.hospitalId,
              idPaciente: paciente.idPersona,
              idPersona: session.persona.id,
              idFarmaco: payload.idFarmaco,
              unidades: payload.unidades ?? null,
              dosis: payload.dosis ?? null,
              descripcion: payload.descripcion ?? null,
              fechaVencimiento: payload.fechaVencimiento ?? null,
            })
          }
        />
      ) : null}
    </div>
  );
}
