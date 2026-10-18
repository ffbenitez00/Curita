import { Button } from '@heroui/react';
import { Menu, X, LayoutDashboard } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { Logo } from '@/components/Logo';
import { Container } from '@/components/layout/Container';
import { useAuth } from '@/context/AuthContext';
import { resolveLanding } from '@/lib/landing';
import type { Session } from '@/types/auth';

const NAV_ITEMS = [
  { label: 'Inicio', hash: 'inicio' },
  { label: 'Funcionalidades', hash: 'funcionalidades' },
  { label: 'Para quién', hash: 'para-quien' },
  { label: 'Cómo funciona', hash: 'como-funciona' },
] as const;

type DestinoAuth = '/auth/sign-in' | '/auth/sign-up';

function Brand() {
  return (
    <Link
      to="/"
      className="flex items-center gap-2 rounded-lg font-semibold text-darkest-primary focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none"
    >
      <Logo className="" withName={true} />
    </Link>
  );
}

export function Header() {
  const navigate = useNavigate();
  const { status, session, signOut } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  const close = () => setIsOpen(false);
  const isAuthenticated = status === 'authenticated' && session !== null;

  const handleSignOut = () => {
    signOut();
    navigate('/auth/sign-in', { replace: true });
  };

  // Con sesion activa el acceso publico no aplica: se ignora el destino y se
  // lleva a la sesion a su propio area.
  const irAAuth = (destino: DestinoAuth, sesion: Session | null) => {
    close();
    if (sesion) {
      navigate(resolveLanding(sesion), { replace: true });
      return;
    }
    navigate(destino);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-pure-white/85 backdrop-blur">
      <Container>
        <div className="flex h-24 items-center justify-between gap-4">
          <Brand />

          <nav
            aria-label="Secciones"
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.hash}
                to={{ pathname: '/', hash: `#${item.hash}` }}
                className="rounded-lg px-3 py-2 text-sm font-medium text-primary-dark/80 transition-colors hover:bg-primary-lighter hover:text-darkest-primary focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {isAuthenticated ? (
              <>
                <Link
                  to={{ pathname: '/dashboard' }}
                  className="flex items-center gap-1 rounded-3xl px-2.5 py-2 text-sm font-medium text-primary-dark/80 transition-colors hover:bg-primary-lighter hover:text-darkest-primary focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none"
                >
                  <LayoutDashboard className="size-4" />
                  <span className="text-sm text-primary-dark/80">
                    {/* {session?.persona?.nombre} {session?.persona?.apellido} */}
                    Ir a panel
                  </span>
                </Link>
                <Button variant="ghost" size="sm" onPress={handleSignOut}>
                  Cerrar sesión
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onPress={() => irAAuth('/auth/sign-in', session)}
                >
                  Iniciar sesión
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onPress={() => irAAuth('/auth/sign-up', session)}
                >
                  Crear cuenta
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={isOpen}
            aria-controls="menu-publico"
            onClick={() => setIsOpen((previous) => !previous)}
            className="inline-flex size-10 items-center justify-center rounded-lg text-darkest-primary transition-colors hover:bg-primary-lighter focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none md:hidden"
          >
            {isOpen ? (
              <X className="size-5" aria-hidden="true" />
            ) : (
              <Menu className="size-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </Container>

      {isOpen ? (
        <div
          id="menu-publico"
          className="border-t border-border bg-pure-white md:hidden"
        >
          <Container className="flex flex-col gap-1 py-4">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.hash}
                to={{ pathname: '/', hash: `#${item.hash}` }}
                onClick={close}
                className="rounded-lg px-3 py-2 text-sm font-medium text-primary-dark/80 transition-colors hover:bg-primary-lighter hover:text-darkest-primary"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2">
              {isAuthenticated ? (
                <Button
                  variant="ghost"
                  className="w-full"
                  onPress={handleSignOut}
                >
                  Cerrar sesión
                </Button>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    className="w-full"
                    onPress={() => irAAuth('/auth/sign-in', session)}
                  >
                    Iniciar sesión
                  </Button>
                  <Button
                    variant="primary"
                    className="w-full"
                    onPress={() => irAAuth('/auth/sign-up', session)}
                  >
                    Crear cuenta
                  </Button>
                </>
              )}
            </div>
          </Container>
        </div>
      ) : null}
    </header>
  );
}
