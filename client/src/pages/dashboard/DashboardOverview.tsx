import { Card, Chip } from '@heroui/react';

import { AsyncState } from '@/components/dashboard/AsyncState';
import { useDashboardResumen } from '@/hooks/useDashboardResumen';

const INDICADORES = [
  { key: 'hospitalesActivos', label: 'Hospitales' },
  { key: 'usuariosActivos', label: 'Usuarios' },
  { key: 'pacientesActivos', label: 'Pacientes' },
] as const;

function DashboardOverview() {
  const { data, isPending, isError, refetch } = useDashboardResumen();

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-primary-dark/60">
          Resumen general del sistema
        </p>
      </header>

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
                          {new Date(evento.fecha).toLocaleDateString('es-AR')}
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
    </section>
  );
}

export default DashboardOverview;
