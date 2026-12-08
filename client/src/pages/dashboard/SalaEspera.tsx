import { Input } from '@heroui/react';
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { SalaEsperaTable } from '@/components/atencion/SalaEsperaTable';
import { SeleccionHospital } from '@/components/hospitales/SeleccionHospital';
import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { useHospitalScope } from '@/hooks/useHospitalScope';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { useRegistrarEstadoTurno, useSalaEspera } from '@/hooks/useTurnos';
import { mensajeDeError } from '@/lib/api-errors';
import { hoyGmt3, rangoHorario } from '@/lib/turnos';
import type { TurnoListado } from '@/types/turno';

function nombrePaciente(turno: TurnoListado | null): string {
  if (!turno) return '';
  return `${turno.pacienteApellido ?? ''}, ${turno.pacienteNombre ?? ''}`.trim();
}

/**
 * Sala de espera virtual del médico: cola del día con las atenciones en curso
 * primero, inicio confirmado y acceso directo a la consulta.
 */
export default function SalaEspera() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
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
  const tienePermiso = useTienePermiso();
  const puedeVerSala = tienePermiso('turnos.atender');
  const puedeCancelar = tienePermiso('turnos.cancelar');

  const sala = useSalaEspera(
    { hospitalId, fecha },
    {
      enabled: Boolean(hospitalId) && puedeVerSala,
      refetchInterval: 15_000,
    },
  );
  const registrarEstado = useRegistrarEstadoTurno();
  const [turnoAIniciar, setTurnoAIniciar] = useState<TurnoListado | null>(null);
  const [turnoACancelar, setTurnoACancelar] = useState<TurnoListado | null>(
    null,
  );
  const [confirmoInicio, setConfirmoInicio] = useState(false);

  function setParam(nombre: string, valor: string) {
    const next = new URLSearchParams(searchParams);
    if (valor) next.set(nombre, valor);
    else next.delete(nombre);
    setSearchParams(next, { replace: true });
  }

  function irAAtencion(turno: TurnoListado) {
    navigate(`/dashboard/atencion/${turno.id}?hospitalId=${hospitalId}`);
  }

  async function confirmarInicio() {
    if (!turnoAIniciar) return;
    try {
      await registrarEstado.mutateAsync({
        id: turnoAIniciar.id,
        payload: { hospitalId, estado: 'en_atencion' },
      });
      irAAtencion(turnoAIniciar);
    } catch {
      // El toast de la mutación ya informa el error; el modal queda abierto
      // para reintentar con el mismo turno.
    }
  }

  /**
   * El médico cierra el turno cuando el paciente no se presentó o no está en
   * la sala. La transición es `en_espera → cancelado`; el turno desaparece de
   * la cola y queda registrado el actor.
   */
  async function confirmarCancelacion() {
    if (!turnoACancelar) return;
    try {
      await registrarEstado.mutateAsync({
        id: turnoACancelar.id,
        payload: { hospitalId, estado: 'cancelado' },
      });
      setTurnoACancelar(null);
    } catch {
      // El modal queda abierto con el error para reintentar.
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-4">
        <div>
          <h1 className="text-2xl font-semibold">Sala de espera</h1>
          <p className="text-sm text-primary-dark/60">
            Tus pacientes del día. La lista se actualiza automáticamente cuando
            recepción los deja en espera.
          </p>
        </div>
        <HospitalScopeSelect
          hospitales={hospitales}
          value={hospitalId}
          onChange={(id) => setHospitalId(id)}
          isLoading={cargandoHospitales}
          esGlobal={esGlobal}
          puedeCambiarPorContexto={puedeCambiarPorContexto}
          className="w-full sm:w-fit sm:max-w-full"
        />
      </header>

      {requiereSeleccion ? (
        <SeleccionHospital
          hospitales={hospitales}
          isLoading={cargandoHospitales}
          onSelect={(id) => setHospitalId(id)}
          titulo="Elegí un hospital para ver la sala de espera"
        />
      ) : !hospitalId ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-sm text-primary-dark/60">
          {cargandoHospitales
            ? 'Cargando hospitales...'
            : 'No hay un hospital disponible para esta sección.'}
        </p>
      ) : !puedeVerSala ? (
        <p className="rounded-lg border border-border bg-pure-white p-6 text-sm text-primary-dark/60">
          Tu rol actual no tiene permiso para ver la sala de espera.
        </p>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-pure-white p-4">
            <div className="max-w-xs">
              <FormField name="fecha" label="Fecha">
                <Input
                  type="date"
                  value={fecha}
                  onChange={(evento) => setParam('fecha', evento.target.value)}
                />
              </FormField>
            </div>
          </section>

          <SalaEsperaTable
            turnos={sala.data.filas}
            isLoading={sala.isPending}
            isError={sala.isError}
            onRetry={() => void sala.refetch()}
            onIniciar={(turno) => {
              registrarEstado.reset();
              setConfirmoInicio(false);
              setTurnoAIniciar(turno);
            }}
            onContinuar={irAAtencion}
            puedeCancelar={puedeCancelar}
            onCancelar={(turno) => {
              registrarEstado.reset();
              setTurnoACancelar(turno);
            }}
            turnoIniciandoId={
              registrarEstado.isPending ? (turnoAIniciar?.id ?? null) : null
            }
          />
        </>
      )}

      <Modal
        isOpen={Boolean(turnoAIniciar)}
        onOpenChange={(abierto) => {
          if (!abierto && !registrarEstado.isPending) setTurnoAIniciar(null);
        }}
        title="Iniciar atención"
        description="El turno pasará a “En atención” y el paciente quedará marcado como siendo atendido."
        onConfirm={() => void confirmarInicio()}
        confirmLabel="Iniciar atención"
        confirmDisabled={!confirmoInicio}
        isLoading={registrarEstado.isPending}
        isError={Boolean(registrarEstado.error)}
        errorMessage={mensajeDeError(registrarEstado.error)}
      >
        {turnoAIniciar ? (
          <div className="space-y-2 text-sm">
            <p>
              <span className="font-medium">Paciente:</span>{' '}
              {nombrePaciente(turnoAIniciar)}
            </p>
            <p>
              <span className="font-medium">Horario:</span>{' '}
              {rangoHorario(turnoAIniciar.horaInicio, turnoAIniciar.horaFin)}
            </p>
            <p>
              <span className="font-medium">Especialidad:</span>{' '}
              {turnoAIniciar.especialidadNombre}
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
            <p className="text-primary-dark/60">
              Al inciar, vas a poder revisar el historial clínico del paciente.
            </p>
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={Boolean(turnoACancelar)}
        onOpenChange={(abierto) => {
          if (!abierto && !registrarEstado.isPending) setTurnoACancelar(null);
        }}
        title="Cancelar turno"
        description="Usalo si el paciente no se presentó o no está en la sala de espera."
        onConfirm={() => void confirmarCancelacion()}
        confirmLabel="Cancelar turno"
        confirmVariant="danger-soft"
        cancelLabel="Volver"
        isLoading={registrarEstado.isPending}
        isError={Boolean(registrarEstado.error)}
        errorMessage={mensajeDeError(registrarEstado.error)}
      >
        {turnoACancelar ? (
          <div className="space-y-2 text-sm">
            <p>
              <span className="font-medium">Paciente:</span>{' '}
              {nombrePaciente(turnoACancelar)}
            </p>
            <p>
              <span className="font-medium">Horario:</span>{' '}
              {rangoHorario(turnoACancelar.horaInicio, turnoACancelar.horaFin)}
            </p>
            <p>
              <span className="font-medium">Especialidad:</span>{' '}
              {turnoACancelar.especialidadNombre}
            </p>
            <p className="text-primary-dark/60">
              El turno quedará como «Cancelado» y saldrá de tu sala de espera.
              Esta acción no se puede deshacer.
            </p>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
