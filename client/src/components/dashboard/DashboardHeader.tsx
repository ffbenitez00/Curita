import { ChevronRight, Menu } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import { UserMenu } from '@/components/dashboard/UserMenu';
import { VistaSelector } from '@/components/dashboard/VistaSelector';
import { useVista } from '@/context';
import { labelForPath } from '@/lib/dashboard-nav';
import { etiquetaDeVista } from '@/lib/vista-utils';

type Props = {
  persona: { nombre: string; apellido: string; email: string | null };
  /** Sidebar de escritorio en modo iconos (sin texto). */
  minimizada: boolean;
  onSignOut: () => void;
  /** Abre el cajon de navegacion movil del sidebar. */
  onMenuOpen: () => void;
};

export function DashboardHeader({
  persona,
  minimizada,
  onSignOut,
  onMenuOpen,
}: Props) {
  const { pathname } = useLocation();
  const { vistaActiva } = useVista();
  const actual = labelForPath(pathname);

  // Plan 012: el chip del header muestra el rol de la vista activa (con su
  // hospital cuando aplica), no solo SUPER_ADMIN.
  const rolLabel = vistaActiva ? etiquetaDeVista(vistaActiva) : null;

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-border bg-pure-white/85 px-6 backdrop-blur">
      <nav aria-label="Ubicación" className="flex items-center gap-2 text-sm">
        <button
          type="button"
          aria-label="Abrir menú de navegación"
          aria-controls="sidebar-movil"
          onClick={onMenuOpen}
          className="inline-flex size-9 items-center justify-center rounded-lg text-primary-dark transition-colors hover:bg-primary-lighter focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
        <Link
          to="/dashboard"
          className="font-medium text-primary-dark/70 hover:text-darkest-primary"
        >
          Curita
        </Link>
        <ChevronRight
          className="size-4 text-primary-dark/40"
          aria-hidden="true"
        />
        <span className="font-semibold text-darkest-primary">{actual}</span>
      </nav>
      <div className="flex items-center gap-3">
        <VistaSelector compacto={minimizada} />
        <UserMenu persona={persona} rolLabel={rolLabel} onSignOut={onSignOut} />
      </div>
    </header>
  );
}
