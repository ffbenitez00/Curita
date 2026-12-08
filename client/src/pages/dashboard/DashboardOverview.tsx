import { Card, Chip } from '@heroui/react';
import { ArrowRight } from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';

import { AsyncState } from '@/components/dashboard/AsyncState';
import { useVista } from '@/context';
import { useDashboardResumen } from '@/hooks/useDashboardResumen';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { filtrarNavGrupos } from '@/lib/dashboard-nav';
import { leerRolActivo } from '@/lib/rol-activo';

const INDICADORES = [
  { key: 'hospitalesActivos', label: 'Hospitales' },
  { key: 'usuariosActivos', label: 'Usuarios' },
  { key: 'pacientesActivos', label: 'Pacientes' },
] as const;

function DashboardOverview() {
  const { vistaActiva } = useVista();
  const tienePermiso = useTienePermiso();

  // Plan 012/013: los KPIs del sistema los ve solo la vista SUPER_ADMIN global
  // (el server lo exige con `dashboardRequireRole`). Esa vista tambien ve el
  // acceso rapido debajo; el resto de los roles solo el acceso rapido de su
  // vista (los mismos items de la nav filtrados por rol + permiso).
  const esSuperAdminGlobal =
    vistaActiva?.nombre === 'SUPER_ADMIN' && vistaActiva.idHospital === null;
  const rolActivoSincronizado =
    vistaActiva !== null && leerRolActivo() === vistaActiva.id;

  const { data, isPending, isError, refetch } = useDashboardResumen(
    esSuperAdminGlobal && rolActivoSincronizado,
  );

  const accesoRapido = useMemo(() => {
    if (!vistaActiva) return [];
    return filtrarNavGrupos(vistaActiva.nombre, tienePermiso)
      .flatMap((grupo) => grupo.items)
      .filter((item) => item.to !== '/dashboard');
  }, [vistaActiva, tienePermiso]);

  const grillaAccesos = (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {accesoRapido.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className="rounded-xl focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none"
          >
            <Card className="h-full transition-shadow hover:shadow-lg">
              <Card.Content className="flex items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-lighter text-primary-dark">
                  <Icon className="size-5" aria-hidden="true" />
                </div>
                <p className="min-w-0 flex-1 font-medium text-darkest-primary">
                  {item.label}
                </p>
                <ArrowRight
                  className="size-4 shrink-0 text-primary-dark/50"
                  aria-hidden="true"
                />
              </Card.Content>
            </Card>
          </Link>
        );
      })}
    </div>
  );

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-primary-dark/60">
          {esSuperAdminGlobal
            ? 'Resumen general del sistema'
            : 'Atajos a las secciones de tu rol activo'}
        </p>
      </header>

      {esSuperAdminGlobal ? (
        <div className="space-y-6">
          <AsyncState
            isLoading={isPending}
            isError={isError}
            onRetry={() => void refetch()}
          >
            {data ? (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-3">
                  {INDICADORES.map((indicador) => (
                    <Card key={indicador.key}>
                      <Card.Content>
                        <p className="text-sm text-primary-dark/60">
                          {indicador.label}
                        </p>
                        <p className="text-3xl font-semibold">
                          {data.indicadores[indicador.key]}
                        </p>
                      </Card.Content>
                    </Card>
                  ))}
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <Card>
                    <Card.Header>
                      <Card.Title>Actividad reciente</Card.Title>
                    </Card.Header>
                    <Card.Content className="space-y-2 text-sm">
                      {data.actividadReciente.length === 0 ? (
                        <p className="text-primary-dark/60">
                          Sin actividad reciente.
                        </p>
                      ) : (
                        data.actividadReciente.map((evento, index) => (
                          <div
                            key={`${evento.tipo}-${evento.fecha}-${index}`}
                            className="flex items-center justify-between border-b border-border py-2 last:border-0"
                          >
                            <span>{evento.descripcion}</span>
                            <span className="text-xs text-primary-dark/50">
                              {new Date(evento.fecha).toLocaleDateString(
                                'es-AR',
                              )}
                            </span>
                          </div>
                        ))
                      )}
                    </Card.Content>
                  </Card>

                  <Card>
                    <Card.Header>
                      <Card.Title>Estado de hospitales</Card.Title>
                    </Card.Header>
                    <Card.Content className="space-y-2 text-sm">
                      {data.hospitales.length === 0 ? (
                        <p className="text-primary-dark/60">
                          Sin hospitales registrados.
                        </p>
                      ) : (
                        data.hospitales.map((hospital) => (
                          <div
                            key={hospital.id}
                            className="flex items-center justify-between border-b border-border py-2 last:border-0"
                          >
                            <span>{hospital.nombre}</span>
                            <Chip size="sm">
                              {hospital.activo ? 'Activo' : 'Dado de baja'}
                            </Chip>
                          </div>
                        ))
                      )}
                    </Card.Content>
                  </Card>
                </div>
              </div>
            ) : null}
          </AsyncState>

          <section className="space-y-3">
            <h2 className="text-lg font-semibold">Accesos rápidos</h2>
            {grillaAccesos}
          </section>
        </div>
      ) : (
        grillaAccesos
      )}
    </section>
  );
}

export default DashboardOverview;
