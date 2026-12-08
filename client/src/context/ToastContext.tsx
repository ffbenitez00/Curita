import { createContext, useContext } from 'react';

type ToastType = 'success' | 'error' | 'warning' | 'info';

export type Toast = {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  /** Duración en ms; `0` = queda hasta cerrarlo. */
  duration?: number;
  /** idVistas que habilitan la operación (403 `ROL_NO_SELECCIONADO`): el
   *  contenedor las renderiza como CTAs "Cambiar a <rol>". */
  rolesSugeridos?: string[];
};

export type ToastContextType = {
  toasts: Toast[];
  showToast: (toast: Omit<Toast, 'id'>) => void;
  hideToast: (id: string) => void;
};

export const ToastContext = createContext<ToastContextType | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
