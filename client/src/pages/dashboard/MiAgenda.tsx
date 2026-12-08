import { Button, Input } from '@heroui/react';
import { CalendarCheck, CalendarX, Clock3, Users } from 'lucide-react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { SeleccionHospital } from '@/components/hospitales/SeleccionHospital';
import { TurnosCalendar } from '@/components/turnos/TurnosCalendar';
import { FormField } from '@/components/ui/FormField';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { useAuth } from '@/context/AuthContext';
import { useHospitalScope } from '@/hooks/useHospitalScope';
import { useConsultorios, useTurnos } from '@/hooks/useTurnos';
import { contarDias, generarRango, hoyGmt3, sumarDias } from '@/lib/turnos';
import type { ListarTurnosQuery } from '@/types/turno';

const DIAS_RANGO = 14;
const MAX_DIAS_RANGO = 31;

// La agenda del médico es de solo lectura: el calendario no usa selección ni
// edición, pero mantiene la misma interfaz que la vista de gestión.
const SIN_SELECCION = new Set<string>();
const SIN_ACCION = () => {};

/**
 * Agenda personal del MEDICO: solo los turnos donde figura como profesional.
 * Permite ver de un vistazo qué pacientes tiene tomados y qué horarios siguen
 * disponibles, sin exponer la programación de tandas.
 */
export default function MiAgenda() {
  const { session } = useAuth();
  const idPersona = session?.persona.id ?? '';
  const [searchParams, setSearchParams] = useSearchParams();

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
      idPersona,
      porPagina: 100,
    }),
    [hospitalId, desde, hasta, idPersona],
  );

  const { data, isPending, isError, refetch } = useTurnos(query, {
    enabled: Boolean(hospitalId && idPersona && !errorRango),
    refetchInterval: 60_000,
  });

  const { consultorios } = useConsultorios(hospitalId, {
    enabled: Boolean(hospitalId) && !errorRango,
  });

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

  const resumen = useMemo(() => {
    const disponibles = data.filas.filter(
      (turno) => turno.estado === 'disponible',
    ).length;
    const tomados = data.filas.filter(
      (turno) =>
        turno.idPaciente &&
        turno.estado !== 'cancelado' &&
        turno.estado !== 'ausente',
    ).length;
    return {
      total: data.filas.length,
      disponibles,
      tomados,
      pendientes: data.filas.filter(
        (turno) =>
          turno.estado === 'solicitado' || turno.estado === 'en_espera',
      ).length,
    };
  }, [data.filas]);

  function setParam(nombre: string, valor: string) {
    const next = new URLSearchParams(searchParams);
    if (valor) next.set(nombre, valor);
    else next.delete(nombre);
    setSearchParams(next, { replace: true });
  }

  function moverRango(dias: number) {
    const next = new URLSearchParams(searchParams);
    next.set('desde', sumarDias(desde, dias));
    next.set('hasta', sumarDias(hasta, dias));
    setSearchParams(next, { replace: true });
  }

  function irAHoy() {
    const next = new URLSearchParams(searchParams);
    next.set('desde', hoy);
    next.set('hasta', sumarDias(hoy, DIAS_RANGO - 1));
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Mi agenda</h1>
          <p className="text-sm text-primary-dark/60">
            Turnos a tu nombre: consultá qué pacientes tenés que atender y qué
            horarios siguen disponibles.
          </p>
        </div>
        <HospitalScopeSelect
          hospitales={hospitales}
          value={hospitalId}
          onChange={(id) => setParam('hospitalId', id)}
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
          onSelect={(id) => setParam('hospitalId', id)}
          titulo="Elegí un hospital para ver tu agenda"
        />
      ) : !hospitalId ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-sm text-primary-dark/60">
          {cargandoHospitales
            ? 'Cargando hospitales...'
            : 'No hay un hospital disponible para esta sección.'}
        </p>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-pure-white p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Resumen
                icono={CalendarCheck}
                label="Turnos en el rango"
                valor={resumen.total}
              />
              <Resumen
                icono={Users}
                label="Pacientes asignados"
                valor={resumen.tomados}
              />
              <Resumen
                icono={Clock3}
                label="Por recepcionar o en espera"
                valor={resumen.pendientes}
              />
              <Resumen
                icono={CalendarX}
                label="Horarios disponibles"
                valor={resumen.disponibles}
              />
            </div>
          </section>

          <section className="space-y-3 rounded-xl border border-border bg-pure-white p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

          {!errorRango ? (
            <>
              <TurnosCalendar
                dias={rango}
                turnos={data.filas}
                nombresMedicos={nombresMedicos}
                nombresEspecialidades={nombresEspecialidades}
                numerosConsultorios={numerosConsultorios}
                seleccionados={SIN_SELECCION}
                onToggle={SIN_ACCION}
                onToggleDia={SIN_ACCION}
                onEditarConsultorio={SIN_ACCION}
                puedeSeleccionar={false}
                puedeEditarConsultorio={false}
                mostrarPaciente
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
        </>
      )}
    </div>
  );
}

function Resumen({
  icono: Icono,
  label,
  valor,
}: {
  icono: typeof CalendarCheck;
  label: string;
  valor: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-pale-grey/40 px-3 py-2.5">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pure-white text-primary-dark">
        <Icono className="size-4" aria-hidden="true" />
      </span>
      <div>
        <p className="text-xl font-semibold text-darkest-primary tabular-nums">
          {valor}
        </p>
        <p className="text-xs text-primary-dark/60">{label}</p>
      </div>
    </div>
  );
}
