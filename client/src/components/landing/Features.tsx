import { Card } from '@heroui/react';
import {
  Building2,
  CalendarClock,
  ClipboardList,
  ShieldCheck,
} from 'lucide-react';

import { Container } from '@/components/layout/Container';

const FEATURES = [
  {
    icon: ClipboardList,
    title: 'Historia clínica centralizada',
    description:
      'Toda la información del paciente en un expediente único, disponible para quien corresponda.',
  },
  {
    icon: CalendarClock,
    title: 'Turnos y agenda',
    description:
      'Reservá, reprogramá y seguí los turnos de cada profesional sin llamados ni papeles.',
  },
  {
    icon: ShieldCheck,
    title: 'Roles y permisos',
    description:
      'Cada persona accede solo a lo que le corresponde, con permisos por rol e institución.',
  },
  {
    icon: Building2,
    title: 'Gestión de instituciones',
    description:
      'Administrá hospitales, equipos y sedes desde un panel pensado para la operación diaria.',
  },
  // {
  //   icon: BarChart3,
  //   title: 'Métricas y reportes',
  //   description:
  //     'Indicadores de actividad y ocupación para decidir con información confiable.',
  // },
  // {
  //   icon: MonitorSmartphone,
  //   title: 'Acceso multiplataforma',
  //   description:
  //     'Usá Curita desde la web o el celular, con la misma experiencia y los mismos datos.',
  // },
] as const;

export function Features() {
  return (
    <section
      id="funcionalidades"
      className="scroll-mt-20 border-y border-border bg-pure-white py-16 sm:py-20 lg:py-24"
    >
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wide text-primary-dark uppercase">
            Funcionalidades
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-darkest-primary sm:text-4xl">
            Todo lo que necesitás, en un solo sistema
          </h2>
          <p className="mt-4 text-base text-primary-dark/70">
            Desde el turno hasta el reporte, Curita cubre el día a día de la
            atención sin sumar complejidad.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-2">
          {FEATURES.map((feature) => (
            <Card key={feature.title} className="h-full">
              <Card.Content className="space-y-4 pt-6">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary-lighter text-primary-dark">
                  <feature.icon className="size-5" aria-hidden="true" />
                </span>
                <Card.Title className="text-lg">{feature.title}</Card.Title>
                <Card.Description>{feature.description}</Card.Description>
              </Card.Content>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
