import { HeroBackground } from '@/components/landing/HeroBackground';
import { Container } from '@/components/layout/Container';

const STEPS = [
  {
    title: 'Creá tu cuenta',
    description:
      'Registrate en pocos minutos con tus datos personales y de contacto.',
  },
  {
    title: 'Accedé a tu panel',
    description: 'Iniciá sesión y entrá a la vista que corresponde a tu rol.',
  },
  {
    title: 'Gestioná tu salud',
    description:
      'Reservá turnos, consultá historias y coordiná con tu equipo desde ahí.',
  },
] as const;

export function HowItWorks() {
  return (
    <section
      id="como-funciona"
      className="relative isolate scroll-mt-20 overflow-hidden bg-primary-dark py-16 text-pure-white sm:py-20 lg:py-24"
    >
      <HeroBackground variant="dark" />
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wide text-primary-light uppercase">
            Cómo funciona
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Empezá en tres pasos
          </h2>
          <p className="mt-4 text-base text-primary-light/90">
            Sin instalaciones ni configuraciones complejas. Creás tu cuenta y
            empezás a usarlo.
          </p>
        </div>

        <ol className="mt-12 grid gap-8 lg:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="relative text-center lg:text-left">
              <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary-light text-lg font-bold text-primary-dark lg:mx-0">
                {index + 1}
              </span>
              <h3 className="mt-5 text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-primary-light/90">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
