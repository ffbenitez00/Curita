import { createContext, useContext, useEffect, useRef } from 'react';

import type {
  AccionFormularioIA,
  EstadoFormularioIA,
  FormularioIA,
  FormularioSugeridoIA,
} from '@/types/ia';

export type InteraccionFormularioIA = {
  /** Lee el estado actual del formulario; se trata como dato, no permiso. */
  estado: () => EstadoFormularioIA;
  /** Ejecuta solo una acción declarada por el propio formulario. */
  ejecutar: (accion: AccionFormularioIA) => boolean | Promise<boolean>;
  /**
   * Cambia cuando cambia el estado interno del formulario. El widget lo usa
   * para releer `estado()` y mostrar el resumen y la confirmación.
   */
  clave: string;
};

export type RegistroFormularioIA = {
  id: string;
  aplicar: (valores: Record<string, string>) => void;
  /** Opcional: los formularios sin interacción siguen funcionando igual. */
  interaccion?: InteraccionFormularioIA;
};

export type RegistroActivoIA = RegistroFormularioIA & {
  descriptor: FormularioIA | null;
};

export type ValorFormulariosIA = {
  /** Catálogo del servidor; el cliente no define campos por su cuenta. */
  formularios: FormularioIA[];
  activo: RegistroActivoIA | null;
  registrar: (registro: RegistroFormularioIA) => () => void;
  /** Registra quién abre cada formulario (la página que lo contiene). */
  registrarApertura: (id: string, abrir: () => void) => () => void;
  /** Abre el formulario sugerido en su pantalla; no consulta al chat. */
  iniciarCargaGuiada: (formulario: FormularioSugeridoIA) => void;
  /** Avisa que cambió el estado del formulario abierto. */
  notificarCambio: () => void;
};

export const IaFormulariosContext = createContext<ValorFormulariosIA | null>(
  null,
);

export function useIaFormulariosContext(): ValorFormulariosIA {
  const contexto = useContext(IaFormulariosContext);
  if (!contexto) {
    throw new Error(
      'Los hooks de IA deben usarse dentro de IaFormulariosProvider.',
    );
  }
  return contexto;
}

/** Registra el formulario abierto para que el asistente pueda completarlo. */
export function useRegistrarFormularioIA(
  id: string,
  activo: boolean,
  aplicar: (valores: Record<string, string>) => void,
  interaccion?: InteraccionFormularioIA,
): void {
  const { registrar, notificarCambio } = useIaFormulariosContext();
  const aplicarRef = useRef(aplicar);
  const interaccionRef = useRef(interaccion);
  const clave = interaccion?.clave ?? '';

  useEffect(() => {
    aplicarRef.current = aplicar;
    interaccionRef.current = interaccion;
  }, [aplicar, interaccion]);

  // El estado cambia por dentro del formulario: se avisa al provider para que
  // el widget relea `estado()` sin depender de un render ajeno.
  useEffect(() => {
    if (activo) notificarCambio();
  }, [activo, clave, notificarCambio]);

  useEffect(() => {
    if (!activo) return;
    return registrar({
      id,
      aplicar: (valores) => aplicarRef.current(valores),
      interaccion: {
        estado: () =>
          interaccionRef.current?.estado() ?? {
            paso: '',
            valores: {},
            faltan: [],
            accionesDisponibles: [],
          },
        ejecutar: (accion) => interaccionRef.current?.ejecutar(accion) ?? false,
        clave,
      },
    });
  }, [activo, id, registrar, clave]);
}

/**
 * La página que contiene un formulario registra cómo abrirlo. Si el usuario
 * llegó desde una carga guiada, la apertura se ejecuta en cuanto la página se
 * monta; antes se guarda como pendiente.
 */
export function useAbrirFormularioIA(id: string, abrir: () => void): void {
  const { registrarApertura } = useIaFormulariosContext();
  const abrirRef = useRef(abrir);

  useEffect(() => {
    abrirRef.current = abrir;
  }, [abrir]);

  useEffect(
    () => registrarApertura(id, () => abrirRef.current()),
    [id, registrarApertura],
  );
}

export function useFormularioIAActivo(): RegistroActivoIA | null {
  return useIaFormulariosContext().activo;
}
