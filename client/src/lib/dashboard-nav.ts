import {
  Building2,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  ClipboardCheck,
  ClipboardList,
  FileSearch,
  HeartPulse,
  History,
  LayoutDashboard,
  Pill,
  ReceiptText,
  NotebookPen,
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
      {
        label: 'Configuración',
        to: '/dashboard/configuracion',
        icon: Settings,
        roles: ['*'],
      },
    ],
  },
  {
    title: 'Administración',
    items: [
      {
        label: 'Hospitales',
        to: '/dashboard/hospitales',
        icon: Building2,
        roles: ['SUPER_ADMIN'],
        permiso: 'hospitales.ver',
      },
      {
        label: 'Usuarios',
        to: '/dashboard/usuarios',
        icon: Users,
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'AUDITOR'],
        permiso: 'usuarios.ver',
      },
      {
        label: 'Profesionales',
        to: '/dashboard/profesionales',
        icon: Stethoscope,
        // Directorio asistencial: no administra cuentas ni roles de seguridad.
        // El endpoint de profesionales sigue reservado a administradores.
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN'],
        permiso: 'profesionales.ver',
      },
      {
        label: 'Roles y permisos',
        to: '/dashboard/roles',
        icon: ShieldCheck,
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN'],
        permiso: 'roles.ver',
      },
      {
        label: 'Auditoría',
        to: '/dashboard/auditoria',
        icon: ScrollText,
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'AUDITOR'],
        permiso: 'auditoria.ver',
      },
    ],
  },
  {
    title: 'Clínica',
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
        label: 'Emitir receta',
        to: '/dashboard/recetas/emitir',
        icon: NotebookPen,
        roles: ['SUPER_ADMIN', 'MEDICO'],
        permiso: 'recetas.emitir',
      },
      {
        label: 'Mis emisiones',
        to: '/dashboard/recetas/emitidas',
        icon: ReceiptText,
        // Vista independiente del médico: el servidor fuerza el prescriptor
        // desde la sesión, así que aquí solo aparecen sus propias recetas.
        roles: ['SUPER_ADMIN', 'MEDICO'],
        permiso: 'recetas.ver',
      },
      {
        label: 'Estudios',
        to: '/dashboard/estudios',
        icon: FileSearch,
        // Verificacion de estudios: aprobar/rechazar materializa condiciones.
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'MEDICO'],
        permiso: 'estudios.verificar',
      },
      {
        label: 'Condiciones y contraindicaciones',
        to: '/dashboard/condiciones',
        icon: HeartPulse,
        // La nav sigue la vista: con `condiciones.ver` se ve en modo lectura;
        // la escritura (gestionar) se resuelve dentro de la pagina, como en
        // `/dashboard/roles` con `HOSPITAL_ADMIN`.
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'MEDICO'],
        permiso: 'condiciones.ver',
      },
    ],
  },
  {
    title: 'Turnos',
    items: [
      {
        label: 'Mi agenda',
        to: '/dashboard/mi-agenda',
        icon: CalendarCheck,
        // Agenda personal del médico: sus turnos como profesional, con el
        // paciente asignado y los horarios que siguen disponibles.
        roles: ['MEDICO'],
        permiso: 'turnos.ver',
      },
      {
        label: 'Turnos',
        to: '/dashboard/turnos',
        icon: CalendarDays,
        // Agenda del hospital: programar tandas (administradores) y brindar
        // turnos por DNI (recepción). La autoridad la da `turnos.ver`.
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'RECEPCIONISTA'],
        permiso: 'turnos.ver',
      },
      {
        label: 'Recepción',
        to: '/dashboard/recepcion',
        icon: ClipboardCheck,
        // Panel operativo del dia: recepcionar y asignar turnos.
        roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'RECEPCIONISTA'],
        permiso: 'turnos.recepcionar',
      },
      {
        label: 'Sala de espera',
        to: '/dashboard/sala-espera',
        icon: ClipboardList,
        // Vista clínica del médico: iniciar y continuar las atenciones del día.
        // Es parte del flujo del turno aunque la acción sea clínica.
        roles: ['SUPER_ADMIN', 'MEDICO'],
        permiso: 'turnos.atender',
      },
      {
        label: 'Solicitar turno',
        to: '/dashboard/solicitar-turno',
        icon: CalendarPlus,
        // Portal del paciente: reservar turnos disponibles de todos los hospitales.
        roles: ['PACIENTE'],
        permiso: 'turnos.solicitar',
      },
      {
        label: 'Mis turnos',
        to: '/dashboard/mis-turnos',
        icon: CalendarClock,
        // Portal del paciente: ver y cancelar las solicitudes propias.
        roles: ['PACIENTE'],
        permiso: 'turnos.solicitar',
      },
    ],
  },
  {
    title: 'Farmacia',
    items: [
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
    ],
  },
  {
    title: 'Mi salud',
    items: [
      {
        label: 'Mis estudios',
        to: '/dashboard/mis-estudios',
        icon: FileSearch,
        // Portal del paciente: cargar estudios con sus condiciones y archivos.
        roles: ['PACIENTE'],
        permiso: 'estudios.subir',
      },
      {
        label: 'Mis recetas',
        to: '/dashboard/mis-recetas',
        icon: ReceiptText,
        // Portal del paciente: recetas emitidas en todos los hospitales.
        roles: ['PACIENTE'],
        permiso: 'recetas.ver',
      },
      {
        label: 'Mi historial',
        to: '/dashboard/mi-historial',
        icon: History,
        // Portal del paciente: historial clínico propio de todos los hospitales.
        roles: ['PACIENTE'],
        permiso: 'historial.propio',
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

/**
 * Roles de la vista para una ruta del dashboard, tomados del item de nav.
 * `undefined` = acceso general (cualquier rol con el permiso). Es la fuente
 * única para que la guarda de ruta no diverja del menú: hay permisos
 * compartidos con otras funciones y ocultar el link no protege la URL.
 */
export function rolesDeVista(to: string): string[] | undefined {
  const item = NAV_GROUPS.flatMap((grupo) => grupo.items).find(
    (item) => item.to === to,
  );
  if (!item || item.roles.includes('*')) return undefined;
  return item.roles;
}

export function labelForPath(pathname: string): string {
  if (pathname === '/dashboard' || pathname === '/dashboard/') {
    return 'Dashboard';
  }
  if (/^\/dashboard\/pacientes\/[^/]+\/historial$/.test(pathname)) {
    return 'Historial clínico';
  }
  if (/^\/dashboard\/atencion\/[^/]+$/.test(pathname)) {
    return 'Atención médica';
  }
  const match = NAV_GROUPS.flatMap((grupo) => grupo.items).find(
    (item) => item.to === pathname,
  );
  return match?.label ?? 'Dashboard';
}
