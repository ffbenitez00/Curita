import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Decorator } from '@storybook/react-vite';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';

import { AuthContext, type AuthContextValue } from '@/context/AuthContext';
import { ToastProvider } from '@/components/ui/Toast';
import { VistaContext } from '@/context';
import type { Vista } from '@/context/VistaContextValue';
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
};

const VISTA_ADMIN: Vista = {
  id: idVista('rol-admin', 'global'),
  idRol: 'rol-admin',
  nombre: 'SUPER_ADMIN',
  idHospital: null,
  hospitalNombre: null,
};

export const VISTAS_MOCK: Vista[] = [VISTA_ADMIN, VISTA_STAFF];

export const vistaContextMock = {
  vistas: VISTAS_MOCK,
  vistaActiva: VISTA_STAFF,
  setVistaActiva: () => {},
  esVistaStaff: true,
  cambiarVista: () => {},
};

export const withVista: Decorator = (Story) => (
  <MemoryRouter initialEntries={['/dashboard/usuarios']}>
    <VistaContext.Provider value={vistaContextMock}>
      <Story />
    </VistaContext.Provider>
  </MemoryRouter>
);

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
  },
  roles: [
    {
      id: 'rol-admin',
      nombre: 'SUPER_ADMIN',
      idHospital: null,
    },
  ],
  permisos: [],
  hospitales: [],
};

const SIN_SESION: AuthContextValue = {
  status: 'unauthenticated',
  session: null,
  signIn: async () => {
    throw new Error('No disponible en Storybook.');
  },
  signOut: () => {},
};

const CON_SESION: AuthContextValue = {
  status: 'authenticated',
  session: SESION_MOCK,
  signIn: async () => SESION_MOCK,
  signOut: () => {},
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
 * `withVistaYSesion([])` simula a un usuario sin ningun permiso de nav.
 */
export const withVistaYSesion = (
  permisos: string[] = PERMISOS_NAV,
): Decorator =>
  function WithVistaYSesion(Story) {
    return (
      <MemoryRouter initialEntries={['/dashboard/usuarios']}>
        <AuthContext.Provider
          value={{ ...CON_SESION, session: { ...SESION_MOCK, permisos } }}
        >
          <VistaContext.Provider value={vistaContextMock}>
            <Story />
          </VistaContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>
    );
  };

/** Sesion con `must_change_password` en true: dispara el banner de /cuenta. */
export const sesionConClaveInicial: AuthContextValue = {
  status: 'authenticated',
  session: {
    ...SESION_MOCK,
    usuario: { ...SESION_MOCK.usuario, mustChangePassword: true },
  },
  signIn: async () => SESION_MOCK,
  signOut: () => {},
};

/**
 * La pagina `/cuenta` necesita router (links y navegacion), sesion, cliente de
 * queries (las mutaciones) y toasts. Cada story arma su propio QueryClient para
 * que una cache no se Filtren a la siguiente.
 */
export const conCuenta = (value: AuthContextValue = CON_SESION): Decorator =>
  function ConCuenta(Story) {
    const [queryClient] = useState(
      () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    );
    return (
      <MemoryRouter initialEntries={['/cuenta']}>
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
      },
    ],
    hospitales: [
      {
        id: 'hospital-norte',
        nombre: 'Hospital Norte',
        roles: ['HOSPITAL_ADMIN'],
      },
    ],
  },
  signIn: async () => SESION_MOCK,
  signOut: () => {},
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
