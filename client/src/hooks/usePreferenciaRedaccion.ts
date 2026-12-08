import { useSyncExternalStore } from 'react';

import {
  escribirRedaccionHabilitado,
  leerRedaccionHabilitado,
  suscribirPreferenciasIA,
} from '@/lib/preferencias-ia';

/** Preferencia local de la redacción (`curita.ia.redaccion.habilitado`). */
export function usePreferenciaRedaccion() {
  const habilitado = useSyncExternalStore(
    suscribirPreferenciasIA,
    leerRedaccionHabilitado,
  );

  return { habilitado, setHabilitado: escribirRedaccionHabilitado };
}
