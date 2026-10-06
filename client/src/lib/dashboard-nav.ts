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

export type NavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  roles: string[];
};

export type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'General',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, roles: ['*'] },
    ],
  },
  {
    title: 'Gestión',
    items: [
      { label: 'Hospitales', to: '/dashboard/hospitales', icon: Building2, roles: ['SUPER_ADMIN'] },
      { label: 'Usuarios', to: '/dashboard/usuarios', icon: Users, roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN'] },
      { label: 'Roles y permisos', to: '/dashboard/roles', icon: ShieldCheck, roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN'] },
    ],
  },
  {
    title: 'Operación',
    items: [
      { label: 'Pacientes', to: '/dashboard/pacientes', icon: UserRound, roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'MEDICO', 'ENFERMERO', 'RECEPCIONISTA', 'FARMACEUTA', 'AUDITOR'] },
      {
        label: 'Profesionales',
        to: '/dashboard/profesionales',
        icon: Stethoscope,
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'MEDICO', 'ENFERMERO', 'FARMACEUTA', 'AUDITOR'],
      },
      { label: 'Farmacia', to: '/dashboard/farmacia', icon: Pill, roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'FARMACEUTA', 'RECEPCIONISTA'] },
    ],
  },
  {
    title: 'Sistema',
    items: [
      { label: 'Auditoría', to: '/dashboard/auditoria', icon: ScrollText, roles: ['SUPER_ADMIN', 'AUDITOR'] },
      {
        label: 'Configuración',
        to: '/dashboard/configuracion',
        icon: Settings,
        roles: ['*'],
      },
    ],
  },
];

export function filtrarNavGrupos(rolActivo: string | null): typeof NAV_GROUPS {
  if (!rolActivo) return [];

  return NAV_GROUPS.map((grupo) => {
    const itemsFiltrados = grupo.items.filter((item) => {
      if (item.roles.includes('*')) return true;
      return item.roles.includes(rolActivo);
    });
    return { ...grupo, items: itemsFiltrados };
  }).filter((grupo) => grupo.items.length > 0);
}

export function labelForPath(pathname: string): string {
  if (pathname === '/dashboard' || pathname === '/dashboard/') {
    return 'Dashboard';
  }
  const match = NAV_GROUPS.flatMap((grupo) => grupo.items).find(
    (item) => item.to === pathname,
  );
  return match?.label ?? 'Dashboard';
}
