import { Button, Card } from '@heroui/react';
import { Building2, Check, Stethoscope, User } from 'lucide-react';
import { useNavigate } from 'react-router';

import { HeroBackground } from '@/components/landing/HeroBackground';
import { Container } from '@/components/layout/Container';

const AUDIENCES = [
  {
    icon: Building2,
    title: 'Administración',
    description:
      'Supervisá la operación completa de tu institución desde un panel.',
    benefits: [
      'Instituciones y sedes',
      'Usuarios, roles y permisos',
      'Métricas y reportes',
    ],
  },
  {
    icon: User,
    title: 'Pacientes',
    description:
      'Gestioná tu salud sin vueltas, desde donde estés y cuando quieras.',
    benefits: [
      'Reservá y reprogramá turnos',
      'Consultá tu historia clínica',
      'Seguí tus estudios y resultados',
    ],
  },
  {
    icon: Stethoscope,
    title: 'Profesionales y staff',
    description:
      'Organizá tu agenda y atendé con la información del paciente a mano.',
    benefits: [
      'Agenda y disponibilidad',
      'Historia clínica compartida',
      'Coordinación con el equipo',
    ],
  },
] as const;

export function Audiences() {
  const navigate = useNavigate();

  return (
    <section
      id="para-quien"
      className="relative isolate scroll-mt-20 overflow-hidden py-16 sm:py-20 lg:py-24"
    >
      <HeroBackground />
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wide text-primary-dark uppercase">
            Para quién
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-darkest-primary sm:text-4xl">
            Una plataforma, tres formas de usarla
          </h2>
          <p className="mt-4 text-base text-primary-dark/70">
            Cada rol ve lo que necesita. Todos comparten la misma información,
            siempre actualizada.
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {AUDIENCES.map((audience) => (
            <Card key={audience.title} className="flex h-full flex-col">
              <Card.Header className="flex-row items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary-dark text-primary-light">
                  <audience.icon className="size-5" aria-hidden="true" />
                </span>
                <Card.Title>{audience.title}</Card.Title>
              </Card.Header>
              <Card.Content className="flex-1 space-y-4">
                <Card.Description>{audience.description}</Card.Description>
                <ul className="space-y-2">
                  {audience.benefits.map((benefit) => (
                    <li key={benefit} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 size-4 shrink-0 text-primary-dark"
                        aria-hidden="true"
                      />
                      <span className="text-sm text-primary-dark/80">
                        {benefit}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card.Content>
              <Card.Footer className="pt-2">
                {audience.title == 'Pacientes' ? (
                  <Button
                    variant="tertiary"
                    size="sm"
                    className="w-full"
                    onPress={() => navigate('/auth/sign-up')}
                  >
                    Crear cuenta
                  </Button>
                ) : (
                  <></>
                )}
              </Card.Footer>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
