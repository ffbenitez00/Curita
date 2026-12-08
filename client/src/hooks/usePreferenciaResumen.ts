import { useSyncExternalStore } from 'react';

import {
  escribirResumenHabilitado,
  leerResumenHabilitado,
  suscribirPreferenciasIA,
} from '@/lib/preferencias-ia';

/** Preferencia local del resumen clínico (`curita.ia.resumen.habilitado`). */
export function usePreferenciaResumen() {
  const habilitado = useSyncExternalStore(
    suscribirPreferenciasIA,
    leerResumenHabilitado,
  );

  return { habilitado, setHabilitado: escribirResumenHabilitado };
}
