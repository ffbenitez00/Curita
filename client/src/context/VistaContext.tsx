import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { useNavigate } from 'react-router';

import { useAuth } from '@/context/AuthContext';
import { homeDeVista, vistasDeSession } from '@/lib/vista-utils';
import { VistaContext, type Vista } from './VistaContextValue';

const VISTA_ACTIVA_KEY = 'curita.vista.activa';

export function VistaProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const navigate = useNavigate();

  const vistas = useMemo(() => vistasDeSession(session), [session]);

  const [vistaActiva, setVistaActivaState] = useState<Vista | null>(null);
  const isInitialized = useRef(false);

  useEffect(() => {
    if (vistas.length === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVistaActivaState(null);
      return;
    }

    if (isInitialized.current) {
      return;
    }
    isInitialized.current = true;

    const stored = localStorage.getItem(VISTA_ACTIVA_KEY);
    // Se acepta el idRol guardado por versiones previas a `id`.
    const found =
      vistas.find((vista) => vista.id === stored) ??
      vistas.find((vista) => vista.idRol === stored) ??
      vistas[0];
    setVistaActivaState(found);
  }, [vistas]);

  useEffect(() => {
    if (vistaActiva) {
      localStorage.setItem(VISTA_ACTIVA_KEY, vistaActiva.id);
    }
  }, [vistaActiva]);

  const setVistaActiva = useCallback((vista: Vista) => {
    setVistaActivaState(vista);
  }, []);

  const cambiarVista = useCallback(
    (id: string) => {
      const vista = vistas.find((v) => v.id === id);
      if (vista) {
        setVistaActivaState(vista);
        navigate(homeDeVista(vista), { replace: true });
      }
    },
    [vistas, navigate],
  );

  const esVistaStaff = useMemo(() => {
    if (!vistaActiva) return false;
    return vistaActiva.nombre !== 'PACIENTE';
  }, [vistaActiva]);

  return (
    <VistaContext.Provider
      value={{
        vistas,
        vistaActiva,
        setVistaActiva,
        esVistaStaff,
        cambiarVista,
      }}
    >
      {children}
    </VistaContext.Provider>
  );
}
