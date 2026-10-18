import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { MemoryRouter } from 'react-router';

import { AuthContext } from '@/context/AuthContext';
import { VistaContext } from '@/context';
import DashboardOverview from '@/pages/dashboard/DashboardOverview';
import {
  sesionSuperAdmin,
  vistaContextMock,
  VISTAS_MOCK,
  withVistaYSesion,
} from '@/stories/decorators';
import type { DashboardResumen } from '@/types/dashboard';

const RESUMEN_MOCK: DashboardResumen = {
  indicadores: {
    hospitalesActivos: 5,
    usuariosActivos: 42,
    pacientesActivos: 128,
  },
  actividadReciente: [
    {
      tipo: 'usuario',
      descripcion: 'Ana Pérez actualizó su perfil',
      fecha: '2026-10-01T10:00:00Z',
    },
    {
      tipo: 'hospital',
      descripcion: 'Hospital Sur dado de baja',
      fecha: '2026-09-28T14:30:00Z',
    },
  ],
  hospitales: [
    { id: 'hospital-norte', nombre: 'Hospital Norte', activo: true },
    { id: 'hospital-sur', nombre: 'Hospital Sur', activo: false },
  ],
};

const meta = {
  title: 'Dashboard/Overview',
  component: DashboardOverview,
  parameters: { layout: 'fullscreen' },
  tags: ['autodocs'],
} satisfies Meta<typeof DashboardOverview>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * `DashboardOverview` siempre usa `useQuery` (el hook), aunque el resumen quede
 * deshabilitado para los roles staff: todas las stories necesitan un
 * `QueryClientProvider`.
 */
const conQueryClient: Decorator = function ConQueryClient(Story) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false } },
      }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <Story />
    </QueryClientProvider>
  );
};

/** Acceso rápido para un rol staff (MEDICO): no llama al endpoint de resumen. */
export const AccesoRapidoStaff: Story = {
  decorators: [conQueryClient, withVistaYSesion()],
};

/**
 * KPIs del sistema + accesos rapidos para la vista SUPER_ADMIN global (resumen
 * sembrado en la cache y sesion con los permisos de nav para la grilla).
 */
export const ResumenSuperAdmin: Story = {
  decorators: [
    (() => {
      const decorator: Decorator = function ConResumenAdmin(Story) {
        const [queryClient] = useState(() => {
          const client = new QueryClient({
            defaultOptions: { queries: { retry: false } },
          });
          client.setQueryData(['dashboard', 'resumen'], RESUMEN_MOCK);
          return client;
        });
        return (
          <MemoryRouter initialEntries={['/dashboard']}>
            <QueryClientProvider client={queryClient}>
              <AuthContext.Provider value={sesionSuperAdmin}>
                <VistaContext.Provider
                  value={{
                    ...vistaContextMock,
                    vistas: VISTAS_MOCK,
                    vistaActiva: VISTAS_MOCK[0], // SUPER_ADMIN global
                    esVistaStaff: false,
                  }}
                >
                  <Story />
                </VistaContext.Provider>
              </AuthContext.Provider>
            </QueryClientProvider>
          </MemoryRouter>
        );
      };
      return decorator;
    })(),
  ],
};
