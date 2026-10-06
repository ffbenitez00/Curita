import { HeartPulse } from 'lucide-react';
import { NavLink } from 'react-router';

import { filtrarNavGrupos } from '@/lib/dashboard-nav';
import { useVista } from '@/context';

export function SidebarHeader() {
  return (
    <div className="flex items-center gap-2 px-4 py-5">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary-dark text-primary-light">
        <HeartPulse className="size-5" aria-hidden="true" />
      </span>
      <span className="text-lg font-semibold tracking-tight">Curita</span>
    </div>
  );
}

export function SidebarNavigation() {
  const { vistaActiva } = useVista();
  const grupos = filtrarNavGrupos(vistaActiva?.nombre ?? null);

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
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-primary-dark text-pure-white'
                        : 'text-primary-dark/80 hover:bg-primary-lighter'
                    }`}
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

export function Sidebar() {
  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-pure-white lg:flex">
      <SidebarHeader />
      <SidebarNavigation />
      <SidebarFooter />
    </aside>
  );
}