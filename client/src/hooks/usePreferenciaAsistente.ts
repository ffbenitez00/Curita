import { useSyncExternalStore } from 'react';

import {
  escribirAsistenteHabilitado,
  leerAsistenteHabilitado,
  suscribirPreferenciasIA,
} from '@/lib/preferencias-ia';

/** Preferencia local del asistente (`curita.ia.asistente.habilitado`). */
export function usePreferenciaAsistente() {
  const habilitado = useSyncExternalStore(
    suscribirPreferenciasIA,
    leerAsistenteHabilitado,
  );

  return { habilitado, setHabilitado: escribirAsistenteHabilitado };
}
