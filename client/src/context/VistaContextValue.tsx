import { createContext, useContext } from 'react';

export type Vista = {
  // Identidad estable de la vista (idRol + hospital). Ver `idVista`.
  id: string;
  idRol: string;
  nombre: string;
  idHospital: string | null;
  hospitalNombre: string | null;
  /** URL opaca del logo del hospital de la vista; `null` si es global. */
  hospitalLogoUrl: string | null;
};

export type VistaContextValue = {
  vistas: Vista[];
  vistaActiva: Vista | null;
  /** Hay más de una asignación y todavía no se eligió contexto. */
  requiereSeleccion: boolean;
  /** Cambio de contexto en curso (sesión, caché y navegación). */
  cambiando: boolean;
  /** Último error al cambiar de contexto; la vista anterior se conserva. */
  errorCambio: string | null;
  esVistaStaff: boolean;
  cambiarVista: (id: string) => Promise<void>;
};

const VistaContext = createContext<VistaContextValue | null>(null);

export { VistaContext };

export function useVista(): VistaContextValue {
  const context = useContext(VistaContext);
  if (!context) {
    throw new Error('useVista debe usarse dentro de VistaProvider.');
  }
  return context;
}
