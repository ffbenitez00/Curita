import { useState } from 'react';
import { useNavigate } from 'react-router';

import { AsyncState } from '@/components/dashboard/AsyncState';
import { HistorialClinico } from '@/components/historial/HistorialClinico';
import { HistorialPreview } from '@/components/historial/HistorialPreview';
import { useVista } from '@/context/VistaContextValue';
import { useMiHistorial } from '@/hooks/useHistorial';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { mensajeDeError } from '@/lib/api-errors';

/** Portal del paciente: su historial clínico general (`historial.propio`). */
export default function MiHistorial() {
  const navigate = useNavigate();
  const { vistaActiva } = useVista();
  const tienePermiso = useTienePermiso();
  const puedeVer = tienePermiso('historial.propio');
  const [modo, setModo] = useState<'historial' | 'impresion'>('historial');
  const historial = useMiHistorial({
    enabled: puedeVer && Boolean(vistaActiva),
  });

  if (modo === 'impresion' && historial.data) {
    return (
      <HistorialPreview
        historial={historial.data}
        alcance="clinico"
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
          Tu rol actual no tiene permiso para ver tu historial clínico.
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
        'No se pudo cargar tu historial clínico.'
      }
      emptyMessage="No se encontró tu historial clínico."
      onRetry={() => void historial.refetch()}
    >
      {historial.data ? (
        <HistorialClinico
          historial={historial.data}
          alcance="clinico"
          titulo="Mi historial clínico"
          volverLabel="Volver al dashboard"
          onImprimir={() => setModo('impresion')}
          onVolver={() => navigate('/dashboard')}
        />
      ) : null}
    </AsyncState>
  );
}
