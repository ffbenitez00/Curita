import {
  Building2,
  HeartPulse,
  LayoutDashboard,
  Pill,
  ReceiptText,
  NotebookPen,
  ScrollText,
  Settings,
  ShieldCheck,
  Stethoscope,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

export type NavItem = {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Roles que pueden ver el item en su vista activa (UX, no seguridad). */
  roles: string[];
  /**
   * Permiso que exige la vista. Es la autoridad de acceso: el item no se
   * renderiza sin el permiso y la ruta se protege con `RequirePermiso`.
   * Los items sin permiso (resumen y cuenta propia) son de acceso general
   * para cualquier rol del area.
   */
  permiso?: string;
};

export type NavGroup = { title: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'General',
    items: [
      {
        label: 'Dashboard',
        to: '/dashboard',
        icon: LayoutDashboard,
        roles: ['*'],
      },
    ],
  },
  {
    title: 'Gestión',
    items: [
      {
        label: 'Hospitales',
        to: '/dashboard/hospitales',
        icon: Building2,
        roles: ['SUPER_ADMIN'],
        permiso: 'hospitales.ver',
      },
      {
        label: 'Roles y permisos',
        to: '/dashboard/roles',
        icon: ShieldCheck,
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN'],
        permiso: 'roles.ver',
      },
    ],
  },
  {
    title: 'Operación',
    items: [
      {
        label: 'Pacientes',
        to: '/dashboard/pacientes',
        icon: UserRound,
        roles: [
          'SUPER_ADMIN',
          'HOSPITAL_ADMIN',
          'MEDICO',
          'ENFERMERO',
          'RECEPCIONISTA',
          'FARMACEUTA',
          'AUDITOR',
        ],
        permiso: 'pacientes.ver',
      },
      {
        label: 'Profesionales',
        to: '/dashboard/profesionales',
        icon: Stethoscope,
        // Fusion de /dashboard/usuarios con /dashboard/profesionales: el panel
        // queda reservado a los administradores (mismo acceso que tenia la
        // vista de usuarios).
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN'],
        permiso: 'usuarios.ver',
      },
      {
        label: 'Farmacia',
        to: '/dashboard/farmacia',
        icon: Pill,
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'FARMACEUTA', 'RECEPCIONISTA'],
        permiso: 'farmacos.ver',
      },
      {
        label: 'Recetas',
        to: '/dashboard/recetas',
        icon: ReceiptText,
        // `recetas.ver` lo traen FARMACEUTA y AUDITOR (staff); el permiso es
        // la autoridad real y el rol solo la vista activa.
        roles: ['SUPER_ADMIN', 'FARMACEUTA', 'AUDITOR'],
        permiso: 'recetas.ver',
      },
      {
        label: 'Emitir receta',
        to: '/dashboard/recetas/emitir',
        icon: NotebookPen,
        roles: ['SUPER_ADMIN', 'MEDICO'],
        permiso: 'recetas.emitir',
      },
      {
        label: 'Condiciones y contraindicaciones',
        to: '/dashboard/condiciones',
        icon: HeartPulse,
        // La nav sigue la vista: con `condiciones.ver` se ve en modo lectura;
        // la escritura (gestionar) se resuelve dentro de la pagina, como en
        // `/dashboard/roles` con `HOSPITAL_ADMIN`.
        roles: ['SUPER_ADMIN', 'MEDICO'],
        permiso: 'condiciones.ver',
      },
    ],
  },
  {
    title: 'Sistema',
    items: [
      {
        label: 'Auditoría',
        to: '/dashboard/auditoria',
        icon: ScrollText,
        roles: ['SUPER_ADMIN', 'AUDITOR'],
        permiso: 'auditoria.ver',
      },
      {
        label: 'Configuración',
        to: '/dashboard/configuracion',
        icon: Settings,
        roles: ['*'],
      },
    ],
  },
];

/**
 * Filtra por la vista activa (rol + hospital, para que la nav refleje lo que
 * el usuario esta viendo) y por permiso (la autoridad de acceso: un item sin
 * su permiso no se renderiza aunque el rol lo permita). Un grupo que queda
 * vacio no se muestra.
 */
export function filtrarNavGrupos(
  rolActivo: string | null,
  tienePermiso: (nombre: string) => boolean,
): typeof NAV_GROUPS {
  if (!rolActivo) return [];

  return NAV_GROUPS.map((grupo) => {
    const itemsFiltrados = grupo.items.filter((item) => {
      const porRol = item.roles.includes('*') || item.roles.includes(rolActivo);
      const porPermiso = !item.permiso || tienePermiso(item.permiso);
      return porRol && porPermiso;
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
