import { HeartPulse } from 'lucide-react';
import { Link } from 'react-router';

import { Container } from '@/components/layout/Container';

const PLATFORM_LINKS = [
  { label: 'Funcionalidades', hash: 'funcionalidades' },
  { label: 'Para quién', hash: 'para-quien' },
  { label: 'Cómo funciona', hash: 'como-funciona' },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-border bg-pure-white">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-2">
          <div className="flex items-center gap-2 font-semibold text-darkest-primary">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary-dark text-primary-light">
              <HeartPulse className="size-5" aria-hidden="true" />
            </span>
            <span className="text-lg tracking-tight">Curita</span>
          </div>
          <p className="mt-4 max-w-sm text-sm text-primary-dark/70">
            La plataforma que conecta pacientes, profesionales e instituciones
            de salud en un solo lugar.
          </p>
        </div>

        <nav aria-label="Plataforma">
          <h2 className="text-sm font-semibold text-darkest-primary">
            Plataforma
          </h2>
          <ul className="mt-4 space-y-3">
            {PLATFORM_LINKS.map((link) => (
              <li key={link.hash}>
                <Link
                  to={{ pathname: '/', hash: `#${link.hash}` }}
                  className="text-sm text-primary-dark/70 transition-colors hover:text-darkest-primary"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Cuenta">
          <h2 className="text-sm font-semibold text-darkest-primary">Cuenta</h2>
          <ul className="mt-4 space-y-3">
            <li>
              <Link
                to="/auth/sign-in"
                className="text-sm text-primary-dark/70 transition-colors hover:text-darkest-primary"
              >
                Iniciar sesión
              </Link>
            </li>
            <li>
              <Link
                to="/auth/sign-up"
                className="text-sm text-primary-dark/70 transition-colors hover:text-darkest-primary"
              >
                Crear cuenta
              </Link>
            </li>
          </ul>
        </nav>
      </Container>

      <div className="border-t border-border">
        <Container className="flex flex-col items-center justify-between gap-2 py-6 text-xs text-primary-dark/60 sm:flex-row">
          <p>
            © {new Date().getFullYear()} Curita. Todos los derechos reservados.
          </p>
          <p>Hecho para el cuidado de la salud.</p>
        </Container>
      </div>
    </footer>
  );
}
