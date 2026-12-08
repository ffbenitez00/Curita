import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Decorator } from '@storybook/react-vite';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';

import { AuthContext, type AuthContextValue } from '@/context/AuthContext';
import { ToastProvider } from '@/components/ui/Toast';
import { VistaContext } from '@/context';
import type { Vista, VistaContextValue } from '@/context/VistaContextValue';
import { idVista } from '@/lib/vista-utils';
import { NAV_GROUPS } from '@/lib/dashboard-nav';
import type { Session } from '@/types/auth';
import { PERMISOS_KEY, ROLES_KEY } from '@/hooks/usePermisos';
import { PERMISOS_MOCK, ROLES_MOCK } from '@/stories/fixtures/roles';

// El proveedor real depende de AuthContext (y por lo tanto de la API), asi que
// las stories inyectan el contexto de vista directamente.
const VISTA_STAFF: Vista = {
  id: idVista('rol-medico', 'hospital-norte'),
  idRol: 'rol-medico',
  nombre: 'MEDICO',
  idHospital: 'hospital-norte',
  hospitalNombre: 'Hospital Norte',
  hospitalLogoUrl: '/logos/11111111111111111111111111111111/hospital-logo.png',
};

const VISTA_ADMIN: Vista = {
  id: idVista('rol-admin', 'global'),
  idRol: 'rol-admin',
  nombre: 'SUPER_ADMIN',
  idHospital: null,
  hospitalNombre: null,
  hospitalLogoUrl: null,
};

export const VISTAS_MOCK: Vista[] = [VISTA_ADMIN, VISTA_STAFF];

export const vistaContextMock: VistaContextValue = {
  vistas: VISTAS_MOCK,
  vistaActiva: VISTA_STAFF,
  requiereSeleccion: false,
  cambiando: false,
  errorCambio: null,
  esVistaStaff: true,
  cambiarVista: async () => {},
};

/** Una sola vista: no hay ningún selector que mostrar. */
export const vistaContextUnica: VistaContextValue = {
  vistas: [VISTA_STAFF],
  vistaActiva: VISTA_STAFF,
  requiereSeleccion: false,
  cambiando: false,
  errorCambio: null,
  esVistaStaff: true,
  cambiarVista: async () => {},
};

const VISTA_FARMACEUTA: Vista = {
  id: idVista('rol-farmaceuta', 'hospital-norte'),
  idRol: 'rol-farmaceuta',
  nombre: 'FARMACEUTA',
  idHospital: 'hospital-norte',
  hospitalNombre: 'Hospital Norte',
  hospitalLogoUrl: '/logos/11111111111111111111111111111111/hospital-logo.png',
};

/** Dos roles del mismo hospital: solo se muestra el selector de rol. */
export const vistaContextMismoHospital: VistaContextValue = {
  vistas: [VISTA_STAFF, VISTA_FARMACEUTA],
  vistaActiva: VISTA_STAFF,
  requiereSeleccion: false,
  cambiando: false,
  errorCambio: null,
  esVistaStaff: true,
  cambiarVista: async () => {},
};

const VISTA_MEDICO_SUR: Vista = {
  ...VISTA_STAFF,
  id: idVista('rol-medico', 'hospital-sur'),
  idHospital: 'hospital-sur',
  hospitalNombre: 'Hospital Sur',
  hospitalLogoUrl: '/logos/22222222222222222222222222222222/hospital-logo.png',
};

/** El mismo rol en dos hospitales: solo se muestra el selector de hospital. */
export const vistaContextMultiHospital: VistaContextValue = {
  vistas: [VISTA_STAFF, VISTA_MEDICO_SUR],
  vistaActiva: VISTA_STAFF,
  requiereSeleccion: false,
  cambiando: false,
  errorCambio: null,
  esVistaStaff: true,
  cambiarVista: async () => {},
};

/** Decorator parametrizable: permite probar distintos conjuntos de vistas. */
export const withVista = (
  value: VistaContextValue = vistaContextMock,
): Decorator =>
  function WithVista(Story) {
    return (
      <MemoryRouter initialEntries={['/dashboard/profesionales']}>
        <VistaContext.Provider value={value}>
          <Story />
        </VistaContext.Provider>
      </MemoryRouter>
    );
  };

const SESION_MOCK: Session = {
  usuario: {
    id: 'usuario-1',
    personaId: 'persona-1',
    mustChangePassword: false,
  },
  persona: {
    id: 'persona-1',
    nombre: 'Ana',
    apellido: 'Pérez',
    email: 'ana@curita.com',
    numeroDocumento: 30123456,
    telefono: '299 555 0001',
    fechaNacimiento: '1990-05-14',
    sexo: 'Femenino',
    domicilio: 'Av. Siempre Viva 742',
    matriculas: [],
  },
  roles: [
    {
      id: 'rol-admin',
      nombre: 'SUPER_ADMIN',
      idHospital: null,
      permisos: [],
    },
  ],
  hospitales: [],
};

const SIN_SESION: AuthContextValue = {
  status: 'unauthenticated',
  session: null,
  signIn: async () => {
    throw new Error('No disponible en Storybook.');
  },
  signOut: () => {},
  refreshSession: async () => {},
};

const CON_SESION: AuthContextValue = {
  status: 'authenticated',
  session: SESION_MOCK,
  signIn: async () => SESION_MOCK,
  signOut: () => {},
  refreshSession: async () => {},
};

// El provider real consulta /auth/me, asi que las stories de componentes que
// dependen de la sesion inyectan el contexto directamente.
export const authOnly = (value: AuthContextValue): Decorator =>
  function AuthOnly(Story) {
    return (
      <AuthContext.Provider value={value}>
        <Story />
      </AuthContext.Provider>
    );
  };

// Los decorators de story se apilan a los de meta: usar este en una story
// sobre una meta que ya trae withAuth anidaria dos routers.
export const withAuth = (value: AuthContextValue = SIN_SESION): Decorator =>
  function WithAuth(Story) {
    return (
      <MemoryRouter>
        <AuthContext.Provider value={value}>
          <Story />
        </AuthContext.Provider>
      </MemoryRouter>
    );
  };

export const conSesion = CON_SESION;
export const sinSesion = SIN_SESION;

/**
 * Permisos del catalogo que habilitan cada item de `NAV_GROUPS` con `permiso`.
 * Se arma desde la propia nav para que la story nunca quede desalineada del
 * filtro real del sidebar.
 */
const PERMISOS_NAV = [
  ...new Set(
    NAV_GROUPS.flatMap((grupo) => grupo.items)
      .map((item) => item.permiso)
      .filter((nombre): nombre is string => Boolean(nombre)),
  ),
];

/**
 * `Sidebar` necesita las tres cosas a la vez: router (`NavLink`), vista activa
 * (filtra por rol) y sesion (filtra por permiso). Van en un solo
 * `MemoryRouter`: apilar `withVista` con `withAuth` anidaria dos routers.
 *
 * Los `permisos` del parametro se asignan al rol de la vista activa
 * (`rol-medico`, MEDICO en Hospital Norte); el SUPER_ADMIN global queda sin
 * permisos para que la story filtre igual que el dashboard real (por rol
 * activo).
 *
 * `withVistaYSesion([])` simula a un usuario sin ningun permiso de nav.
 */
export const withVistaYSesion = (
  permisos: string[] = PERMISOS_NAV,
): Decorator =>
  function WithVistaYSesion(Story) {
    const sesion: Session = {
      ...SESION_MOCK,
      roles: [
        SESION_MOCK.roles[0],
        {
          id: 'rol-medico',
          nombre: 'MEDICO',
          idHospital: 'hospital-norte',
          permisos,
        },
      ],
      hospitales: [
        {
          id: 'hospital-norte',
          nombre: 'Hospital Norte',
          logoUrl: '/logos/11111111111111111111111111111111/hospital-logo.png',
          roles: ['MEDICO'],
        },
      ],
    };
    return (
      <MemoryRouter initialEntries={['/dashboard/profesionales']}>
        <AuthContext.Provider value={{ ...CON_SESION, session: sesion }}>
          <VistaContext.Provider value={vistaContextMock}>
            <Story />
          </VistaContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>
    );
  };

/**
 * Sesion de SUPER_ADMIN global con los permisos de nav completos: el dashboard
 * de esa vista muestra KPIs + accesos rapidos.
 */
export const sesionSuperAdmin: AuthContextValue = {
  status: 'authenticated',
  session: {
    ...SESION_MOCK,
    roles: [
      {
        id: 'rol-admin',
        nombre: 'SUPER_ADMIN',
        idHospital: null,
        permisos: PERMISOS_NAV,
      },
    ],
  },
  signIn: async () => SESION_MOCK,
  signOut: () => {},
  refreshSession: async () => {},
};

/** Sesion con `must_change_password` en true: dispara el banner de configuración. */
export const sesionConClaveInicial: AuthContextValue = {
  status: 'authenticated',
  session: {
    ...SESION_MOCK,
    usuario: { ...SESION_MOCK.usuario, mustChangePassword: true },
  },
  signIn: async () => SESION_MOCK,
  signOut: () => {},
  refreshSession: async () => {},
};

/**
 * La pagina de configuración de cuenta necesita sesion, cliente de queries
 * (las mutaciones) y toasts. Cada story arma su propio QueryClient para que una
 * cache no se filtre a la siguiente.
 */
export const conCuenta = (value: AuthContextValue = CON_SESION): Decorator =>
  function ConCuenta(Story) {
    const [queryClient] = useState(
      () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    );
    return (
      <MemoryRouter initialEntries={['/dashboard/configuracion']}>
        <QueryClientProvider client={queryClient}>
          <AuthContext.Provider value={value}>
            <ToastProvider>
              <Story />
            </ToastProvider>
          </AuthContext.Provider>
        </QueryClientProvider>
      </MemoryRouter>
    );
  };

/** Sesion de un HOSPITAL_ADMIN: puede leer la matriz pero no escribirla. */
export const sesionAdminHospital: AuthContextValue = {
  status: 'authenticated',
  session: {
    ...SESION_MOCK,
    roles: [
      {
        id: 'rol-admin-hospital',
        nombre: 'HOSPITAL_ADMIN',
        idHospital: 'hospital-norte',
        permisos: [],
      },
    ],
    hospitales: [
      {
        id: 'hospital-norte',
        nombre: 'Hospital Norte',
        logoUrl: '/logos/11111111111111111111111111111111/hospital-logo.png',
        roles: ['HOSPITAL_ADMIN'],
      },
    ],
  },
  signIn: async () => SESION_MOCK,
  signOut: () => {},
  refreshSession: async () => {},
};

/**
 * La pagina `/dashboard/roles` pide `/roles` y `/permisos` por HTTP. La story
 * no intercepta `fetch`: ceba la cache del `QueryClient` con los fixtures antes
 * de montar la pagina. Los hooks de permisos usan un `staleTime` de 5 min, asi
 * que los datos sembrados se consideran frescos y ninguna query sale a la red.
 *
 * Interceptar `fetch` desde un `useEffect` no sirve: React corre los effects de
 * los hijos antes que los del padre, asi que las queries ya habian disparado su
 * peticion contra el Storybook (y cada una dejaba un 404 en la consola).
 */
export const conPermisos = (value: AuthContextValue = CON_SESION): Decorator =>
  function ConPermisos(Story) {
    const [queryClient] = useState(() => {
      const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
      });
      client.setQueryData([ROLES_KEY], { items: ROLES_MOCK });
      client.setQueryData([PERMISOS_KEY], { items: PERMISOS_MOCK });
      return client;
    });

    return (
      <MemoryRouter initialEntries={['/dashboard/roles']}>
        <QueryClientProvider client={queryClient}>
          <AuthContext.Provider value={value}>
            <ToastProvider>
              <Story />
            </ToastProvider>
          </AuthContext.Provider>
        </QueryClientProvider>
      </MemoryRouter>
    );
  };
