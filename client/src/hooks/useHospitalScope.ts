import { useEffect } from 'react';
import { useSearchParams } from 'react-router';

import { useVista } from '@/context/VistaContextValue';
import { useHospitales } from '@/hooks/useUsuarios';

/**
 * Alcance hospitalario de una sección del dashboard.
 *
 * - Vista no global: el hospital es el de la vista activa (no editable).
 * - Vista global (p. ej. SUPER_ADMIN): el hospital sale del query `hospitalId`
 *   y debe elegirse explícitamente; no se auto-selecciona el primero.
 */
export function useHospitalScope() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { vistaActiva, vistas } = useVista();
  const { hospitales, isPending, isError } = useHospitales();

  const esGlobal = vistaActiva?.idHospital == null;
  const param = searchParams.get('hospitalId') ?? '';
  const hospitalActivo = vistaActiva?.idHospital ?? '';
  const hospitalId = esGlobal ? param : hospitalActivo;

  useEffect(() => {
    if (esGlobal || !hospitalActivo) return;
    if (param === hospitalActivo) return;
    const next = new URLSearchParams(searchParams);
    next.set('hospitalId', hospitalActivo);
    setSearchParams(next, { replace: true });
  }, [esGlobal, hospitalActivo, param, searchParams, setSearchParams]);

  function setHospitalId(id: string, reiniciarPagina = true) {
    if (!esGlobal) return;
    const next = new URLSearchParams(searchParams);
    if (id) {
      next.set('hospitalId', id);
    } else {
      next.delete('hospitalId');
    }
    if (reiniciarPagina) {
      next.delete('pagina');
    }
    setSearchParams(next, { replace: true });
  }

  const hospitalSeleccionado = hospitales.find(
    (hospital) => hospital.id === hospitalId,
  );
  const puedeCambiarPorContexto =
    !esGlobal &&
    Boolean(
      vistaActiva &&
      vistas.some(
        (vista) =>
          vista.nombre === vistaActiva.nombre &&
          vista.idHospital !== vistaActiva.idHospital,
      ),
    );

  return {
    hospitalId,
    esGlobal,
    hospitales,
    isPending,
    isError,
    setHospitalId,
    requiereSeleccion: esGlobal && hospitalId === '',
    puedeCambiarPorContexto,
    hospitalNombre:
      hospitalSeleccionado?.nombre ??
      (esGlobal ? '' : (vistaActiva?.hospitalNombre ?? '')),
    hospitalLogoUrl:
      hospitalSeleccionado?.logoUrl ??
      (esGlobal ? null : (vistaActiva?.hospitalLogoUrl ?? null)),
  };
}
