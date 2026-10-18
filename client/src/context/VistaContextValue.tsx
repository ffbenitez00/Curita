import { createContext, useContext } from 'react';

export type Vista = {
  // Identidad estable de la vista (idRol + hospital). Ver `idVista`.
  id: string;
  idRol: string;
  nombre: string;
  idHospital: string | null;
  hospitalNombre: string | null;
};

export type VistaContextValue = {
  vistas: Vista[];
  vistaActiva: Vista | null;
  setVistaActiva: (vista: Vista) => void;
  esVistaStaff: boolean;
  cambiarVista: (id: string) => void;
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
