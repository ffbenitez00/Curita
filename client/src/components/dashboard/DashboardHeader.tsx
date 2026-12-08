import { ChevronRight, Menu } from 'lucide-react';
import { Link, useLocation } from 'react-router';

import { UserMenu } from '@/components/dashboard/UserMenu';
import { VistaSelector } from '@/components/dashboard/VistaSelector';
import { labelForPath } from '@/lib/dashboard-nav';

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
  const actual = labelForPath(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between gap-3 border-b border-border bg-pure-white/85 px-4 backdrop-blur sm:px-6">
      <nav
        aria-label="Ubicación"
        className="flex min-w-0 shrink items-center gap-2 text-sm"
      >
        <button
          type="button"
          aria-label="Abrir menú de navegación"
          aria-controls="sidebar-movil"
          onClick={onMenuOpen}
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-primary-dark transition-colors hover:bg-primary-lighter focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none lg:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
        <Link
          to="/dashboard"
          className="hidden shrink-0 font-medium text-primary-dark/70 hover:text-darkest-primary sm:inline"
        >
          Curita
        </Link>
        <ChevronRight
          className="hidden size-4 shrink-0 text-primary-dark/40 sm:block"
          aria-hidden="true"
        />
        <span className="truncate font-semibold text-darkest-primary">
          {actual}
        </span>
      </nav>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-2 sm:gap-3">
        <VistaSelector compacto={minimizada} className="max-w-full min-w-0" />
        <UserMenu persona={persona} onSignOut={onSignOut} />
      </div>
    </header>
  );
}
