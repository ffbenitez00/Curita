import { Tabs } from '@heroui/react';
import { useState } from 'react';

import { MustChangePasswordBanner } from '@/components/cuenta/MustChangePasswordBanner';
import { PasswordForm } from '@/components/cuenta/PasswordForm';
import { PerfilForm } from '@/components/cuenta/PerfilForm';
import { PreferenciasIA } from '@/components/cuenta/PreferenciasIA';
import { useAuth } from '@/context/AuthContext';
import { useCuentaMutations } from '@/hooks/useCuentaMutations';
import { usePreferenciaAsistente } from '@/hooks/usePreferenciaAsistente';
import { usePreferenciaImagenLotes } from '@/hooks/usePreferenciaImagenLotes';
import { usePreferenciaRedaccion } from '@/hooks/usePreferenciaRedaccion';
import { usePreferenciaResumen } from '@/hooks/usePreferenciaResumen';
import { useTieneRolAsignado } from '@/hooks/useTieneRolAsignado';
import { erroresPorCampo } from '@/lib/api-errors';

type Pestana = 'perfil' | 'seguridad' | 'ia';

/** Roles con `historial.ver` en el servidor, para mostrar la preferencia. */
const ROLES_HISTORIAL = new Set([
  'MEDICO',
  'ENFERMERO',
  'HOSPITAL_ADMIN',
  'SUPER_ADMIN',
]);

const CLASES_TABS =
  'w-full gap-1 rounded-xl border border-border bg-pale-grey/60 p-1 *:rounded-lg *:px-4 *:py-2 *:text-sm *:font-medium *:text-primary-dark/60 *:transition-colors *:hover:text-primary-dark *:data-[selected=true]:bg-pure-white *:data-[selected=true]:text-primary-dark *:data-[selected=true]:shadow-sm';

/**
 * Configuración de la cuenta dentro del dashboard. Reutiliza los mismos
 * formularios que el acceso directo histórico `/cuenta`, que ahora redirige
 * acá. Las opciones de IA se filtran por roles asignados, no por el activo.
 */
export default function Configuracion() {
  const { session } = useAuth();
  const [pestana, setPestana] = useState<Pestana>('perfil');
  const { perfil, password } = useCuentaMutations();
  const {
    habilitado: asistenteHabilitado,
    setHabilitado: setAsistenteHabilitado,
  } = usePreferenciaAsistente();
  const {
    habilitado: redaccionHabilitada,
    setHabilitado: setRedaccionHabilitada,
  } = usePreferenciaRedaccion();
  const {
    habilitado: imagenLotesHabilitada,
    setHabilitado: setImagenLotesHabilitada,
  } = usePreferenciaImagenLotes();
  const { habilitado: resumenHabilitado, setHabilitado: setResumenHabilitado } =
    usePreferenciaResumen();
  const puedeRedactar = useTieneRolAsignado('MEDICO');
  const puedeLeerLotes = useTieneRolAsignado('FARMACEUTA');
  const puedeResumir = Boolean(
    session?.roles.some((rol) => ROLES_HISTORIAL.has(rol.nombre)),
  );

  const persona = session?.persona ?? {
    id: '',
    nombre: 'Usuario',
    apellido: '',
    email: null,
    numeroDocumento: null,
    telefono: null,
    fechaNacimiento: null,
    sexo: 'Otro' as const,
    domicilio: null,
    matriculas: [],
  };
  const debeCambiarPassword = session?.usuario.mustChangePassword ?? false;

  return (
    <section className="mx-auto w-full max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Configuración de la cuenta</h1>
        <p className="text-sm text-primary-dark/60">
          {persona.nombre} {persona.apellido}
          {persona.email ? ` · ${persona.email}` : ''}
        </p>
      </header>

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
        <Tabs.List className={CLASES_TABS}>
          <Tabs.Tab id="perfil">Perfil</Tabs.Tab>
          <Tabs.Tab id="seguridad">Seguridad</Tabs.Tab>
          <Tabs.Tab id="ia">Asistente IA</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel id="perfil" className="space-y-6">
          <PerfilForm
            persona={persona}
            isSubmitting={perfil.isPending}
            errores={erroresPorCampo(perfil.error)}
            onSubmit={(payload) => perfil.mutateAsync(payload)}
          />
        </Tabs.Panel>

        <Tabs.Panel id="seguridad" className="space-y-6">
          <PasswordForm
            esObligatorio={debeCambiarPassword}
            isSubmitting={password.isPending}
            errores={erroresPorCampo(password.error)}
            onSubmit={(payload) => password.mutate(payload)}
          />
        </Tabs.Panel>

        <Tabs.Panel id="ia" className="space-y-6">
          <PreferenciasIA
            asistenteHabilitado={asistenteHabilitado}
            onAsistenteChange={setAsistenteHabilitado}
            redaccionHabilitada={redaccionHabilitada}
            onRedaccionChange={setRedaccionHabilitada}
            puedeRedactar={puedeRedactar}
            resumenHabilitado={resumenHabilitado}
            onResumenChange={setResumenHabilitado}
            puedeResumir={puedeResumir}
            imagenLotesHabilitada={imagenLotesHabilitada}
            onImagenLotesChange={setImagenLotesHabilitada}
            puedeLeerLotes={puedeLeerLotes}
          />
        </Tabs.Panel>
      </Tabs>
    </section>
  );
}
