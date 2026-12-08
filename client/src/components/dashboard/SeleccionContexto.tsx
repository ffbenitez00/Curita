import { Button } from '@heroui/react';
import { Building2, Globe, Loader2 } from 'lucide-react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import { useVista } from '@/context';
import { etiquetaDeVista } from '@/lib/vista-utils';

/**
 * Gate del dashboard cuando hay más de una asignación y todavía no se eligió
 * contexto. No se renderiza el `Outlet`: sin una vista válida el backend
 * responde 403 `ROL_NO_SELECCIONADO` en todas las operaciones.
 */
export function SeleccionContexto() {
  const { vistas, requiereSeleccion, cambiando, errorCambio, cambiarVista } =
    useVista();

  if (!requiereSeleccion) {
    return null;
  }

  return (
    <section
      aria-labelledby="seleccion-contexto-titulo"
      className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 rounded-2xl border border-border bg-pure-white p-8 text-center shadow-sm"
    >
      <div className="space-y-2">
        <h2
          id="seleccion-contexto-titulo"
          className="text-xl font-semibold text-darkest-primary"
        >
          Elegí un contexto de trabajo
        </h2>
        <p className="text-sm text-primary-dark/60">
          Tenés más de un rol u hospital asignado. El contexto define qué datos
          podés ver y operar.
        </p>
      </div>

      <div className="grid w-full gap-3 sm:grid-cols-2">
        {vistas.map((vista) => (
          <Button
            key={vista.id}
            variant="outline"
            isDisabled={cambiando}
            onPress={() => void cambiarVista(vista.id)}
            className="h-auto min-h-24 w-full justify-start gap-3 px-4 py-3 text-left"
            aria-label={`Operar como ${etiquetaDeVista(vista)}`}
          >
            {vista.idHospital ? (
              <HospitalLogo
                logoUrl={vista.hospitalLogoUrl}
                nombre={vista.hospitalNombre ?? ''}
                size="sm"
                fallback="iniciales"
              />
            ) : (
              <Globe className="size-5 shrink-0 text-primary-dark/70" />
            )}
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">
                {vista.nombre}
              </span>
              <span className="truncate text-xs text-primary-dark/60">
                {vista.hospitalNombre ?? 'Acceso global'}
              </span>
            </span>
          </Button>
        ))}
      </div>

      {cambiando ? (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-primary-dark/60"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Validando contexto...
        </p>
      ) : null}

      {errorCambio ? (
        <p role="alert" className="text-sm text-red-600">
          {errorCambio} Podés reintentar eligiendo un contexto.
        </p>
      ) : null}

      <p className="flex items-center gap-2 text-xs text-primary-dark/50">
        <Building2 className="size-3.5" aria-hidden="true" />
        La asignación se valida contra el servidor en cada operación.
      </p>
    </section>
  );
}
