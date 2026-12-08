import { useSyncExternalStore } from 'react';

import {
  escribirImagenLotesHabilitado,
  leerImagenLotesHabilitado,
  suscribirPreferenciasIA,
} from '@/lib/preferencias-ia';

/** Preferencia local de lectura de imágenes (`curita.ia.imagen-lotes.habilitado`). */
export function usePreferenciaImagenLotes() {
  const habilitado = useSyncExternalStore(
    suscribirPreferenciasIA,
    leerImagenLotesHabilitado,
  );

  return { habilitado, setHabilitado: escribirImagenLotesHabilitado };
}
