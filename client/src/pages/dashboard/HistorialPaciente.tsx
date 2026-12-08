import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { AsyncState } from '@/components/dashboard/AsyncState';
import { HistorialClinico } from '@/components/historial/HistorialClinico';
import { HistorialPreview } from '@/components/historial/HistorialPreview';
import { useVista } from '@/context/VistaContextValue';
import { useHistorial } from '@/hooks/useHistorial';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { mensajeDeError } from '@/lib/api-errors';
import type { AlcanceHistorial } from '@/types/historial';

/** Historial clínico de un paciente para staff (`historial.ver`). */
export default function HistorialPaciente() {
  const { idPersona } = useParams<{ idPersona: string }>();
  const navigate = useNavigate();
  const { vistaActiva } = useVista();
  const tienePermiso = useTienePermiso();
  const puedeVer = tienePermiso('historial.ver');
  const [searchParams, setSearchParams] = useSearchParams();
  const [modo, setModo] = useState<'historial' | 'impresion'>('historial');

  const esAdmin =
    vistaActiva?.nombre === 'HOSPITAL_ADMIN' ||
    vistaActiva?.nombre === 'SUPER_ADMIN';
  const alcance: AlcanceHistorial =
    esAdmin && searchParams.get('alcance') === 'completo'
      ? 'completo'
      : 'clinico';

  const historial = useHistorial(
    idPersona ?? null,
    alcance,
    vistaActiva?.idHospital ?? undefined,
    { enabled: puedeVer && Boolean(vistaActiva) },
  );

  function cambiarAlcance(nuevo: AlcanceHistorial) {
    const next = new URLSearchParams(searchParams);
    if (nuevo === 'completo') {
      next.set('alcance', 'completo');
    } else {
      next.delete('alcance');
    }
    setSearchParams(next, { replace: true });
    setModo('historial');
  }

  if (modo === 'impresion' && historial.data) {
    return (
      <HistorialPreview
        historial={historial.data}
        alcance={alcance}
        onVolver={() => setModo('historial')}
      />
    );
  }

  if (!puedeVer) {
    return (
      <section className="space-y-4">
        <p
          role="alert"
          className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/70"
        >
          Tu rol actual no tiene permiso para ver el historial clínico.
        </p>
      </section>
    );
  }

  return (
    <AsyncState
      isLoading={historial.isPending}
      isError={historial.isError}
      isEmpty={!historial.data}
      errorMessage={
        mensajeDeError(historial.error) ??
        'No se pudo cargar el historial del paciente.'
      }
      emptyMessage="No se encontró el historial del paciente."
      onRetry={() => void historial.refetch()}
    >
      {historial.data ? (
        <HistorialClinico
          historial={historial.data}
          alcance={alcance}
          puedeCambiarAlcance={esAdmin}
          onAlcanceChange={esAdmin ? cambiarAlcance : undefined}
          onImprimir={() => setModo('impresion')}
          onVolver={() => navigate('/dashboard/pacientes')}
        />
      ) : null}
    </AsyncState>
  );
}
