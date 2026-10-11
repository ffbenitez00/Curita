import { useAuth } from '@/context/AuthContext';
import { useMemo } from 'react';
import { solicitarCambioDeVista } from '@/lib/vista-event';
import { etiquetaDeVista, vistasDeSession } from '@/lib/vista-utils';
import { type Toast } from './Toast';

type Props = {
  toasts: Toast[];
  onClose: (id: string) => void;
};

/**
 * CTAs de un toast `ROL_NO_SELECCIONADO`: las `rolesSugeridos` se resuelven a
 * vistas de la sesión (etiqueta) y cada botón pide el cambio de vista por
 * evento, porque este contenedor vive fuera del `VistaProvider`.
 */
function SugerenciasDeVista({
  toast,
  onClose,
}: {
  toast: Toast;
  onClose: (id: string) => void;
}) {
  const { session } = useAuth();
  const sugeridas = useMemo(
    () =>
      vistasDeSession(session).filter((vista) =>
        toast.rolesSugeridos?.includes(vista.id),
      ),
    [session, toast.rolesSugeridos],
  );

  if (sugeridas.length === 0) {
    return null;
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {sugeridas.map((vista) => (
        <button
          key={vista.id}
          type="button"
          onClick={() => {
            solicitarCambioDeVista(vista.id);
            onClose(toast.id);
          }}
          className="rounded-md border border-current px-2.5 py-1 text-xs font-semibold transition-opacity hover:opacity-70 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none"
        >
          Cambiar a {etiquetaDeVista(vista)}
        </button>
      ))}
    </div>
  );
}

export function ToastContainer({ toasts, onClose }: Props) {
  return (
    <div className="pointer-events-none fixed top-4 right-4 z-50 flex w-80 max-w-md flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex animate-in items-start gap-3 rounded-lg border p-4 shadow-lg duration-300 slide-in-from-top-2 ${
            toast.type === 'success'
              ? 'border-green-200 bg-green-50 text-green-900'
              : toast.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-900'
                : toast.type === 'warning'
                  ? 'border-yellow-200 bg-yellow-50 text-yellow-900'
                  : 'border-blue-200 bg-blue-50 text-blue-900'
          }`}
          role="alert"
        >
          <div className="mt-0.5 flex-shrink-0">
            {toast.type === 'success' && (
              <svg
                className="size-5 text-green-600"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            )}
            {toast.type === 'error' && (
              <svg
                className="size-5 text-red-600"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="15" y1="9" x2="9" y2="15" />
                <line x1="9" y1="9" x2="15" y2="15" />
              </svg>
            )}
            {toast.type === 'warning' && (
              <svg
                className="size-5 text-yellow-600"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            )}
            {toast.type === 'info' && (
              <svg
                className="size-5 text-blue-600"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-sm opacity-80">{toast.description}</p>
            )}
            <SugerenciasDeVista toast={toast} onClose={onClose} />
          </div>
          <button
            onClick={() => onClose(toast.id)}
            className="flex-shrink-0 text-current opacity-50 transition-opacity hover:opacity-100"
            aria-label="Cerrar notificación"
          >
            <svg
              className="size-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
