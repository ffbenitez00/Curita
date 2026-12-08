import { useMemo } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { TurnoComprobante } from '@/components/turnos/TurnoComprobante';
import { useVista } from '@/context/VistaContextValue';
import { usePaciente } from '@/hooks/usePacientes';
import { useTurnoDetalle } from '@/hooks/useTurnos';
import { useHospitales } from '@/hooks/useUsuarios';
import type { TurnoConEstado } from '@/types/turno';

/**
 * Comprobante de un turno. Vive fuera de la guarda de `turnos.programar` para
 * que tanto recepción como el paciente puedan abrirlo con `turnos.ver`.
 */
export default function TurnoComprobantePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { vistaActiva } = useVista();
  const { hospitales } = useHospitales();

  const hospitalId =
    vistaActiva?.idHospital ?? searchParams.get('hospitalId') ?? undefined;

  const { turno, estado, isPending, isError, refetch } = useTurnoDetalle(
    id ?? null,
    hospitalId,
  );

  const pacienteQuery = usePaciente(estado?.idPaciente ?? null, {
    // El portal no tiene el catálogo global: lee su propia ficha por el
    // endpoint del actor. El staff sigue usando el detalle por id.
    propio: vistaActiva?.nombre === 'PACIENTE',
  });

  const hospitalNombre = useMemo(() => {
    // El detalle trae el hospital del turno: el paciente global no tiene un
    // hospital activo ni acceso al catalogo completo de hospitales.
    if (turno?.hospitalNombre) return turno.hospitalNombre;
    const encontrado = hospitales.find((h) => h.id === hospitalId);
    if (encontrado) return encontrado.nombre;
    if (vistaActiva && vistaActiva.idHospital === hospitalId) {
      return vistaActiva.hospitalNombre ?? 'Hospital';
    }
    return 'Hospital';
  }, [hospitales, hospitalId, turno, vistaActiva]);

  const hospitalLogoUrl = useMemo(() => {
    if (turno) return turno.hospitalLogoUrl;
    const encontrado = hospitales.find((h) => h.id === hospitalId);
    if (encontrado) return encontrado.logoUrl;
    if (vistaActiva && vistaActiva.idHospital === hospitalId) {
      return vistaActiva.hospitalLogoUrl;
    }
    return null;
  }, [hospitales, hospitalId, turno, vistaActiva]);

  const detalle: TurnoConEstado | undefined = turno
    ? { turno, estado }
    : undefined;

  return (
    <TurnoComprobante
      detalle={detalle}
      paciente={pacienteQuery.data}
      cargandoPaciente={pacienteQuery.isPending}
      hospitalLogoUrl={hospitalLogoUrl}
      hospitalNombre={hospitalNombre}
      isLoading={isPending}
      isError={isError}
      onRetry={() => void refetch()}
      onVolver={() => navigate(-1)}
    />
  );
}
