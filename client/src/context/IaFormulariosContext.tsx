import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';

import {
  IaFormulariosContext,
  type RegistroActivoIA,
  type RegistroFormularioIA,
  type ValorFormulariosIA,
} from '@/context/ia-formularios';
import type { FormularioIA, FormularioSugeridoIA } from '@/types/ia';

export function IaFormulariosProvider({
  formularios,
  children,
}: {
  formularios: FormularioIA[];
  children: ReactNode;
}) {
  const [registro, setRegistro] = useState<RegistroFormularioIA | null>(null);
  // Fuerza a los consumidores a releer `estado()` cuando el formulario cambia.
  const [, setVersion] = useState(0);
  const aperturas = useRef(new Map<string, () => void>());
  const aperturaPendiente = useRef<string | null>(null);

  const registrar = useCallback((nuevo: RegistroFormularioIA) => {
    setRegistro(nuevo);
    return () => {
      setRegistro((actual) => (actual === nuevo ? null : actual));
    };
  }, []);

  const registrarApertura = useCallback((id: string, abrir: () => void) => {
    aperturas.current.set(id, abrir);
    if (aperturaPendiente.current === id) {
      aperturaPendiente.current = null;
      abrir();
    }
    return () => {
      if (aperturas.current.get(id) === abrir) aperturas.current.delete(id);
    };
  }, []);

  const iniciarCargaGuiada = useCallback((formulario: FormularioSugeridoIA) => {
    const abrir = aperturas.current.get(formulario.id);
    if (abrir) abrir();
    else aperturaPendiente.current = formulario.id;
  }, []);

  const notificarCambio = useCallback(() => {
    setVersion((version) => version + 1);
  }, []);

  const activo = useMemo<RegistroActivoIA | null>(
    () =>
      registro
        ? {
            ...registro,
            descriptor:
              formularios.find((formulario) => formulario.id === registro.id) ??
              null,
          }
        : null,
    [formularios, registro],
  );

  const valor = useMemo<ValorFormulariosIA>(
    () => ({
      formularios,
      activo,
      registrar,
      registrarApertura,
      iniciarCargaGuiada,
      notificarCambio,
    }),
    [
      activo,
      formularios,
      registrar,
      registrarApertura,
      iniciarCargaGuiada,
      notificarCambio,
    ],
  );

  return (
    <IaFormulariosContext.Provider value={valor}>
      {children}
    </IaFormulariosContext.Provider>
  );
}
