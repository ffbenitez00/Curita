import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';

import { Logo } from '@/components/Logo';
import { useVista } from '@/context';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { NAV_GROUPS, filtrarNavGrupos } from '@/lib/dashboard-nav';

type Props = {
  /** Abre el cajon movil (solo aplica por debajo del corte `lg`). */
  open?: boolean;
  /** Cierra el cajon movil. */
  onClose?: () => void;
  /** Modo iconos en escritorio: `w-16`, sin texto (persistido por el layout). */
  minimizada?: boolean;
  /** Alterna el modo iconos; el boton vive en el header del panel. */
  onToggleMinimizada?: () => void;
};

export function SidebarHeader({
  onClose,
  minimizada = false,
  onToggleMinimizada,
}: {
  onClose?: () => void;
  minimizada?: boolean;
  onToggleMinimizada?: () => void;
}) {
  return (
    <div
      className={`flex h-24 flex-col-reverse items-center justify-center px-2 py-14 ${
        minimizada ? '' : ''
      }`}
    >
      <Link
        to="/"
        className="flex items-center gap-2 rounded-lg font-semibold text-darkest-primary focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none"
      >
        <Logo className={minimizada ? '' : undefined} withName={!minimizada} />
      </Link>
      {/* Toggle del modo iconos: vive sobre el panel (solo escritorio). */}
      {onToggleMinimizada ? (
        <button
          type="button"
          aria-label={
            minimizada ? 'Expandir menú lateral' : 'Minimizar menú lateral'
          }
          onClick={onToggleMinimizada}
          className={`hidden size-8 shrink-0 items-center justify-center rounded-lg text-primary-dark transition-colors hover:bg-primary-lighter focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none lg:inline-flex ${
            minimizada ? '' : 'ml-auto'
          }`}
        >
          {minimizada ? (
            <PanelLeftOpen className="size-5" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="size-5" aria-hidden="true" />
          )}
        </button>
      ) : null}
      {onClose ? (
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={onClose}
          className="ml-auto inline-flex size-8 items-center justify-center rounded-lg text-primary-dark transition-colors hover:bg-primary-lighter focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none lg:hidden"
        >
          <X className="my-2 size-5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function SidebarNavigation({
  onNavigate,
  minimizada = false,
}: {
  onNavigate?: () => void;
  minimizada?: boolean;
}) {
  const { vistaActiva } = useVista();
  const tienePermiso = useTienePermiso();
  const { pathname } = useLocation();
  const grupos = filtrarNavGrupos(vistaActiva?.nombre ?? null, tienePermiso);

  // Varios items comparten prefijo (`/recetas` y `/recetas/emitidas`). Resalta
  // solo el más específico para que una ruta hija no pinte también al padre.
  const rutaActiva = NAV_GROUPS.flatMap((grupo) => grupo.items)
    .filter(
      (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
    )
    .reduce<string | null>(
      (masEspecifica, item) =>
        !masEspecifica || item.to.length > masEspecifica.length
          ? item.to
          : masEspecifica,
      null,
    );

  if (grupos.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label="Administración"
      className="flex-1 space-y-4 overflow-y-auto px-2"
    >
      {grupos.map((grupo) => (
        <div key={grupo.title}>
          {!minimizada ? (
            <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-primary-dark/50 uppercase">
              {grupo.title}
            </p>
          ) : (
            <p className="truncate pb-1 text-xs font-semibold tracking-wide text-primary-dark/50 uppercase">
              {grupo.title}
            </p>
          )}
          <ul className="space-y-1">
            {grupo.items.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  onClick={onNavigate}
                  title={minimizada ? item.label : undefined}
                  aria-label={minimizada ? item.label : undefined}
                  aria-current={item.to === rutaActiva ? 'page' : undefined}
                  className={`flex min-h-9 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    minimizada ? 'justify-center' : ''
                  } ${
                    item.to === rutaActiva
                      ? 'bg-primary-dark text-pure-white'
                      : 'text-primary-dark/80 hover:bg-primary-lighter'
                  }`}
                >
                  <item.icon className="size-4 shrink-0" aria-hidden="true" />
                  <span className={minimizada ? 'sr-only' : undefined}>
                    {item.label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SidebarFooter({
  minimizada = false,
}: {
  minimizada?: boolean;
}) {
  return (
    <div className="border-t border-border px-4 py-3 text-xs text-primary-dark/60">
      <span className={minimizada ? 'sr-only' : undefined}>
        Curita · Administración
      </span>
    </div>
  );
}

/**
 * El sidebar tiene dos presentaciones:
 *
 * - Escritorio (`lg` y mas): una columna fija al costado con la altura del
 *   shell (`lg:h-full`); el shell ya tiene alto fijo, asi que no scrollea con
 *   el contenido. En modo iconos se reduce a `w-16`.
 * - Movil (menos de `lg`): un cajon que se desliza desde la izquierda cuando
 *   `open` es `true`, con backdrop para cerrarlo. El boton que lo abre vive en
 *   `DashboardHeader` y solo se ve en movil. El modo iconos no aplica: el cajon
 *   siempre muestra las etiquetas.
 */
export function Sidebar({
  open = false,
  onClose,
  minimizada = false,
  onToggleMinimizada,
}: Props) {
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
      <aside
        className={`hidden shrink-0 flex-col border-r border-border bg-pure-white lg:flex lg:h-full ${
          minimizada ? 'lg:w-16' : 'lg:w-52'
        }`}
      >
        <SidebarHeader
          minimizada={minimizada}
          onToggleMinimizada={onToggleMinimizada}
        />
        <SidebarNavigation minimizada={minimizada} />
        <SidebarFooter minimizada={minimizada} />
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
        <aside className="absolute inset-y-0 left-0 flex w-52 flex-col border-r border-border bg-pure-white shadow-xl transition-transform duration-200">
          <SidebarHeader onClose={onClose} />
          <SidebarNavigation onNavigate={onClose} />
          <SidebarFooter />
        </aside>
      </div>
    </>
  );
}
