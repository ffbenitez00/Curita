import {
  Building2,
  LayoutDashboard,
  Pill,
  ScrollText,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = { label: string; to: string; icon: LucideIcon };
export type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'General',
    items: [{ label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Gestión',
    items: [
      { label: 'Hospitales', to: '/dashboard/hospitales', icon: Building2 },
      { label: 'Usuarios', to: '/dashboard/usuarios', icon: Users },
      { label: 'Roles y permisos', to: '/dashboard/roles', icon: ShieldCheck },
    ],
  },
  {
    title: 'Operación',
    items: [
      { label: 'Pacientes', to: '/dashboard/pacientes', icon: UserRound },
      {
        label: 'Profesionales',
        to: '/dashboard/profesionales',
        icon: Stethoscope,
      },
      { label: 'Farmacia', to: '/dashboard/farmacia', icon: Pill },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { label: 'Auditoría', to: '/dashboard/auditoria', icon: ScrollText },
      {
        label: 'Configuración',
        to: '/dashboard/configuracion',
        icon: Settings,
      },
    ],
  },
];

export function labelForPath(pathname: string): string {
  if (pathname === '/dashboard' || pathname === '/dashboard/') {
    return 'Dashboard';
  }
  const match = NAV_GROUPS.flatMap((grupo) => grupo.items).find(
    (item) => item.to === pathname,
  );
  return match?.label ?? 'Dashboard';
}
