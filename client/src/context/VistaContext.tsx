import { useQueryClient } from '@tanstack/react-query';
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
import { useToast } from '@/context/ToastContext';
import { limpiarRolActivo, escribirRolActivo } from '@/lib/rol-activo';
import { EVENTO_CAMBIAR_VISTA } from '@/lib/vista-event';
import { homeDeVista, vistasDeSession } from '@/lib/vista-utils';
import { getMe } from '@/services/auth.service';
import { VistaContext, type Vista } from './VistaContextValue';

const VISTA_ACTIVA_KEY = 'curita.vista.activa';

function mensajeDeCambio(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'No se pudo cambiar el contexto de trabajo.';
}

export function VistaProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const vistas = useMemo(() => vistasDeSession(session), [session]);

  const [vistaActiva, setVistaActivaState] = useState<Vista | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [errorCambio, setErrorCambio] = useState<string | null>(null);
  const isInitialized = useRef(false);

  useEffect(() => {
    if (vistas.length === 0) {
      isInitialized.current = false;
      localStorage.removeItem(VISTA_ACTIVA_KEY);
      limpiarRolActivo();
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
      vistas.find((vista) => vista.idRol === stored);
    // Con una sola asignación no hay decisión que tomar. Con varias, si no hay
    // una selección previa válida, se exige elegir: no se autoselecciona la
    // primera para no operar en un hospital/rol que el usuario no eligió.
    const inicial = found ?? (vistas.length === 1 ? vistas[0] : null);
    if (!inicial && vistas.length > 1) {
      localStorage.removeItem(VISTA_ACTIVA_KEY);
      limpiarRolActivo();
    } else if (inicial) {
      localStorage.setItem(VISTA_ACTIVA_KEY, inicial.id);
      escribirRolActivo(inicial.id);
    }
    setVistaActivaState(inicial);
  }, [vistas]);

  // Si la sesión se refresca y la vista guardada deja de existir (baja de rol
  // o de hospital), se intenta recuperar otra selección válida; si hay varias,
  // vuelve a quedar pendiente de elección.
  useEffect(() => {
    if (!vistaActiva) {
      return;
    }
    // La asignación sigue existiendo: refrescar el objeto para tomar datos que
    // cambiaron en la sesión, como el logo del hospital.
    const actual = vistas.find((vista) => vista.id === vistaActiva.id);
    if (actual) {
      if (actual !== vistaActiva) {
        localStorage.setItem(VISTA_ACTIVA_KEY, actual.id);
        escribirRolActivo(actual.id);
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setVistaActivaState(actual);
      }
      return;
    }
    const stored = localStorage.getItem(VISTA_ACTIVA_KEY);
    const found =
      vistas.find((vista) => vista.id === stored) ??
      vistas.find((vista) => vista.idRol === stored);
    const siguiente = found ?? (vistas.length === 1 ? vistas[0] : null);
    if (siguiente) {
      localStorage.setItem(VISTA_ACTIVA_KEY, siguiente.id);
      escribirRolActivo(siguiente.id);
    } else {
      localStorage.removeItem(VISTA_ACTIVA_KEY);
      limpiarRolActivo();
    }
    setVistaActivaState(siguiente);
  }, [vistas, vistaActiva]);

  useEffect(() => {
    if (vistaActiva) {
      localStorage.setItem(VISTA_ACTIVA_KEY, vistaActiva.id);
      // El server autoriza por el rol de esta vista (header X-Rol-Activo).
      escribirRolActivo(vistaActiva.id);
    } else {
      localStorage.removeItem(VISTA_ACTIVA_KEY);
      limpiarRolActivo();
    }
  }, [vistaActiva]);

  const cambiarVista = useCallback(
    async (id: string) => {
      if (cambiando) return;

      const target = vistas.find((vista) => vista.id === id);
      // Un id desconocido no pisa el contexto anterior. El backend, igual,
      // valida la asignación real en cada request.
      if (!target) return;

      setCambiando(true);
      setErrorCambio(null);

      try {
        // Se cancela lo que esté en vuelo y se revalida la asignación contra la
        // sesión real antes de escribir el nuevo contexto.
        await queryClient.cancelQueries();
        const fresh = await queryClient.fetchQuery({
          queryKey: ['auth', 'me'],
          queryFn: getMe,
          staleTime: 0,
        });
        const freshVistas = vistasDeSession(fresh);
        const freshTarget = freshVistas.find((vista) => vista.id === id);
        if (!freshTarget) {
          throw new Error('La asignación ya no está disponible.');
        }

        queryClient.setQueryData(['auth', 'me'], fresh);
        setVistaActivaState(freshTarget);
        localStorage.setItem(VISTA_ACTIVA_KEY, freshTarget.id);
        escribirRolActivo(freshTarget.id);

        // Las queries de la vista anterior pertenecen a otro hospital/rol. Se
        // descartan (no solo invalidan) para que el nuevo contexto no muestre
        // datos ajenos mientras recarga.
        queryClient.removeQueries({
          predicate: (query) => query.queryKey[0] !== 'auth',
        });

        navigate(homeDeVista(freshTarget), { replace: true });
        showToast({
          type: 'success',
          title: 'Contexto actualizado',
          description: `Ahora operás como ${freshTarget.nombre}${freshTarget.hospitalNombre ? ` · ${freshTarget.hospitalNombre}` : ''}.`,
        });
      } catch (error) {
        // No se toca la vista activa: se conserva el contexto anterior.
        const message = mensajeDeCambio(error);
        setErrorCambio(message);
        showToast({
          type: 'error',
          title: 'No se pudo cambiar el contexto',
          description: message,
        });
      } finally {
        setCambiando(false);
      }
    },
    [cambiando, vistas, queryClient, navigate, showToast],
  );

  // Las CTAs del toast `ROL_NO_SELECCIONADO` viven fuera del proveedor y piden
  // el cambio por evento; aca se aplica el mismo `cambiarVista` del selector.
  useEffect(() => {
    const alSolicitarCambio = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (id) {
        void cambiarVista(id);
      }
    };
    window.addEventListener(EVENTO_CAMBIAR_VISTA, alSolicitarCambio);
    return () => {
      window.removeEventListener(EVENTO_CAMBIAR_VISTA, alSolicitarCambio);
    };
  }, [cambiarVista]);

  // Al cerrar sesión no se filtra el contexto entre usuarios. El layout se
  // desmonta igual, pero la limpieza evita reutilizar un id de otra sesión.
  useEffect(() => {
    if (session) return;
    localStorage.removeItem(VISTA_ACTIVA_KEY);
    limpiarRolActivo();
  }, [session]);

  // Sincronización en render: los effects corren child-first, así que una query
  // montada en el mismo commit puede dispararse antes de que el effect del
  // provider escriba X-Rol-Activo. Escribir acá garantiza que el header ya esté
  // disponible cuando los hijos disparan fetches al montar.
  if (vistaActiva) {
    escribirRolActivo(vistaActiva.id);
  } else if (vistas.length === 0) {
    limpiarRolActivo();
  }

  const esVistaStaff = useMemo(() => {
    if (!vistaActiva) return false;
    return vistaActiva.nombre !== 'PACIENTE';
  }, [vistaActiva]);

  const requiereSeleccion = vistas.length > 1 && vistaActiva === null;

  return (
    <VistaContext.Provider
      value={{
        vistas,
        vistaActiva,
        requiereSeleccion,
        cambiando,
        errorCambio,
        esVistaStaff,
        cambiarVista,
      }}
    >
      {children}
    </VistaContext.Provider>
  );
}
