import { X } from 'lucide-react';
import { useEffect } from 'react';
import { NavLink } from 'react-router';

import { Logo } from '@/components/Logo';
import { useVista } from '@/context';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { filtrarNavGrupos } from '@/lib/dashboard-nav';

type Props = {
  /** Abre el cajon movil (solo aplica por debajo del corte `lg`). */
  open?: boolean;
  /** Cierra el cajon movil. */
  onClose?: () => void;
};

export function SidebarHeader({ onClose }: { onClose?: () => void }) {
  return (
    <div className="flex items-center gap-2 px-4 py-5">
      <Logo className="size-8" />
      <span className="text-lg font-semibold tracking-tight">Curita</span>
      {onClose ? (
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={onClose}
          className="ml-auto inline-flex size-8 items-center justify-center rounded-lg text-primary-dark transition-colors hover:bg-primary-lighter focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none lg:hidden"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function SidebarNavigation({ onNavigate }: { onNavigate?: () => void }) {
  const { vistaActiva } = useVista();
  const tienePermiso = useTienePermiso();
  const grupos = filtrarNavGrupos(vistaActiva?.nombre ?? null, tienePermiso);

  if (grupos.length === 0) {
    return null;
  }

  return (
    <nav aria-label="Administración" className="flex-1 space-y-4 px-2">
      {grupos.map((grupo) => (
        <div key={grupo.title}>
          <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-primary-dark/50 uppercase">
            {grupo.title}
          </p>
          <ul className="space-y-1">
            {grupo.items.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/dashboard'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-primary-dark text-pure-white'
                        : 'text-primary-dark/80 hover:bg-primary-lighter'
                    }`
                  }
                >
                  <item.icon className="size-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SidebarFooter() {
  return (
    <div className="border-t border-border px-4 py-3 text-xs text-primary-dark/60">
      Curita · Administración
    </div>
  );
}

/**
 * El sidebar tiene dos presentaciones:
 *
 * - Escritorio (`lg` y mas): una columna fija al costado, como siempre.
 * - Movil (menos de `lg`): un cajon que se desliza desde la izquierda cuando
 *   `open` es `true`, con backdrop para cerrarlo. El boton que lo abre vive en
 *   `DashboardHeader` y solo se ve en movil.
 */
export function Sidebar({ open = false, onClose }: Props) {
  useEffect(() => {
    if (!open) {
      return;
    }

    const alTeclearEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose?.();
      }
    };

    const scrollOriginal = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', alTeclearEscape);

    return () => {
      document.body.style.overflow = scrollOriginal;
      window.removeEventListener('keydown', alTeclearEscape);
    };
  }, [open, onClose]);

  return (
    <>
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-pure-white lg:flex">
        <SidebarHeader />
        <SidebarNavigation />
        <SidebarFooter />
      </aside>

      {/* Cajon movil: siendo `invisible` libera el foco y los clicks al cerrar. */}
      <div
        id="sidebar-movil"
        className={`fixed inset-0 z-40 lg:hidden ${
          open ? 'visible' : 'invisible'
        }`}
        aria-hidden={!open}
      >
        <div
          onClick={onClose}
          className={`absolute inset-0 bg-black/40 transition-opacity duration-200 ${
            open ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <aside className="absolute inset-y-0 left-0 flex w-64 flex-col border-r border-border bg-pure-white shadow-xl transition-transform duration-200">
          <SidebarHeader onClose={onClose} />
          <SidebarNavigation onNavigate={onClose} />
          <SidebarFooter />
        </aside>
      </div>
    </>
  );
}
