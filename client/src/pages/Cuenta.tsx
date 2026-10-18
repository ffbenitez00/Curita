import { Tabs } from '@heroui/react';
import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';

import { MustChangePasswordBanner } from '@/components/cuenta/MustChangePasswordBanner';
import { PasswordForm } from '@/components/cuenta/PasswordForm';
import { PerfilForm } from '@/components/cuenta/PerfilForm';
import { UserMenu } from '@/components/dashboard/UserMenu';
import { useAuth } from '@/context/AuthContext';
import { useCuentaMutations } from '@/hooks/useCuentaMutations';
import { erroresPorCampo } from '@/lib/api-errors';
import { resolveLanding } from '@/lib/landing';

type Pestana = 'perfil' | 'seguridad';

const SUPER_ADMIN = 'SUPER_ADMIN';

export default function Cuenta() {
  const { session, signOut } = useAuth();
  const navigate = useNavigate();
  const [pestana, setPestana] = useState<Pestana>('perfil');
  const { perfil, password } = useCuentaMutations();

  const persona = session?.persona ?? {
    id: '',
    nombre: 'Usuario',
    apellido: '',
    email: null,
  };
  const rolLabel = session?.roles.some(
    (rol) => rol.nombre === SUPER_ADMIN && rol.idHospital === null,
  )
    ? SUPER_ADMIN
    : null;
  const debeCambiarPassword = session?.usuario.mustChangePassword ?? false;

  function handleSignOut() {
    signOut();
    navigate('/auth/sign-in', { replace: true });
  }

  return (
    <div className="min-h-screen bg-pale-grey text-darkest-primary">
      <header className="flex h-16 items-center justify-between border-b border-border bg-pure-white px-6">
        <nav aria-label="Ubicación" className="flex items-center gap-1 text-sm">
          <Link
            to={session ? resolveLanding(session) : '/dashboard'}
            className="font-medium text-primary-dark/70 hover:text-darkest-primary"
          >
            Curita
          </Link>
          <ChevronRight
            className="size-4 text-primary-dark/40"
            aria-hidden="true"
          />
          <span className="font-semibold text-darkest-primary">Mi cuenta</span>
        </nav>
        <UserMenu
          persona={persona}
          rolLabel={rolLabel}
          onSignOut={handleSignOut}
        />
      </header>

      <main className="mx-auto w-full max-w-3xl space-y-6 p-6 lg:p-8">
        <div>
          <h1 className="text-2xl font-semibold">Mi cuenta</h1>
          <p className="text-sm text-primary-dark/60">
            {persona.nombre} {persona.apellido}
            {persona.email ? ` · ${persona.email}` : ''}
          </p>
        </div>

        {/* No se puede cerrar: solo desaparece cuando el server acepta el cambio
            de contraseña y la sesion se invalida. */}
        {debeCambiarPassword ? (
          <MustChangePasswordBanner
            onIrASeguridad={() => setPestana('seguridad')}
          />
        ) : null}

        <Tabs
          aria-label="Configuración de la cuenta"
          selectedKey={pestana}
          onSelectionChange={(key) => setPestana(String(key) as Pestana)}
        >
          <Tabs.List>
            <Tabs.Tab id="perfil">Perfil</Tabs.Tab>
            <Tabs.Tab id="seguridad">Seguridad</Tabs.Tab>
          </Tabs.List>

          <Tabs.Panel id="perfil">
            <PerfilForm
              emailInicial={persona.email}
              isSubmitting={perfil.isPending}
              errores={erroresPorCampo(perfil.error)}
              onSubmit={(payload) => perfil.mutate(payload)}
            />
          </Tabs.Panel>

          <Tabs.Panel id="seguridad">
            <PasswordForm
              esObligatorio={debeCambiarPassword}
              isSubmitting={password.isPending}
              errores={erroresPorCampo(password.error)}
              onSubmit={(payload) => password.mutate(payload)}
            />
          </Tabs.Panel>
        </Tabs>
      </main>
    </div>
  );
}
