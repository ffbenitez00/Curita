import { Button, Card, Chip } from '@heroui/react';
import {
  CalendarClock,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useNavigate } from 'react-router';

import { Container } from '@/components/layout/Container';

const HIGHLIGHTS = [
  { icon: CalendarClock, label: 'Turnos al día' },
  { icon: Stethoscope, label: 'Historia clínica' },
  { icon: ShieldCheck, label: 'Datos protegidos' },
] as const;

export function Hero() {
  const navigate = useNavigate();

  return (
    <section id="inicio" className="scroll-mt-20 py-16 sm:py-20 lg:py-28">
      <Container>
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div className="text-center lg:text-left">
            <Chip variant="soft" color="accent" size="sm">
              Plataforma integral de salud
            </Chip>

            <h1 className="mt-5 text-4xl font-bold tracking-tight text-darkest-primary sm:text-5xl lg:text-6xl">
              La gestión de tu salud, simple y conectada
            </h1>

            <p className="mx-auto mt-5 max-w-xl text-base text-primary-dark/75 sm:text-lg lg:mx-0">
              Curita reúne a pacientes, profesionales e instituciones en un solo
              lugar: turnos, historia clínica y administración, sin fricción.
            </p>

            <div className="mt-8 flex flex-row flex-wrap justify-center gap-3 lg:justify-start">
              <Button
                variant="primary"
                size="lg"
                onPress={() => navigate('/auth/sign-up')}
              >
                Crear cuenta
              </Button>
              <Button
                variant="outline"
                size="lg"
                onPress={() => navigate('/auth/sign-in')}
              >
                Iniciar sesión
              </Button>
            </div>

            <p className="mt-4 text-sm text-primary-dark/60">
              Gratis para pacientes · Sin tarjetas de crédito
            </p>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-primary-lighter blur-2xl" />
            <Card className="w-full">
              <Card.Header className="flex-row items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary-light text-primary-dark">
                  <HeartPulse className="size-6" aria-hidden="true" />
                </span>
                <div>
                  <Card.Title>Tu panel de salud</Card.Title>
                  <Card.Description>
                    Todo en un mismo lugar, según tu rol.
                  </Card.Description>
                </div>
              </Card.Header>
              <Card.Content className="space-y-3 pt-2">
                {HIGHLIGHTS.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-3 rounded-xl border border-border bg-pale-grey px-4 py-3"
                  >
                    <item.icon
                      className="size-5 text-primary-dark"
                      aria-hidden="true"
                    />
                    <span className="text-sm font-medium text-darkest-primary">
                      {item.label}
                    </span>
                    <span className="ml-auto size-2 rounded-full bg-primary-light" />
                  </div>
                ))}
              </Card.Content>
            </Card>
          </div>
        </div>
      </Container>
    </section>
  );
}
