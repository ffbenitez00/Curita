import { Button } from '@heroui/react';
import { Building2, ChevronDown, Globe } from 'lucide-react';
import { useMemo, useState } from 'react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import { useVista } from '@/context';
import type { Vista } from '@/context/VistaContextValue';
import { etiquetaDeVista } from '@/lib/vista-utils';

type Props = {
  /**
   * idVistas de los roles que habilitan la sección (mismo formato del header
   * `X-Rol-Activo`). Llegan del guard `RequirePermiso` (que los arma desde la
   * sesión) o, en una mutación, del `details.rolSugerido` del server.
   */
  rolesSugeridos: string[];
};

/**
 * Aviso en-ruta de "rol no seleccionado": la vista activa no cubre la sección
 * pero otro rol asignado sí. Usa la misma presentación que el gate de hospital
 * y ofrece un selector desplegable (con el estilo del scope de SUPER_ADMIN)
 * para cambiar a la vista que tenga el permiso.
 */
export function RolNoSeleccionado({ rolesSugeridos }: Props) {
  const { vistas, cambiarVista } = useVista();
  const [abierto, setAbierto] = useState(false);
  const [seleccion, setSeleccion] = useState('');

  const sugeridas = useMemo(
    () =>
      rolesSugeridos
        .map((id) => vistas.find((vista) => vista.id === id))
        .filter((vista): vista is Vista => Boolean(vista)),
    [rolesSugeridos, vistas],
  );

  const elegida =
    sugeridas.find((vista) => vista.id === seleccion) ?? sugeridas[0] ?? null;

  return (
    <section
      aria-labelledby="rol-no-seleccionado-titulo"
      className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 rounded-2xl border border-border bg-pure-white p-8 text-center shadow-sm"
    >
      <div className="space-y-2">
        <h2
          id="rol-no-seleccionado-titulo"
          className="text-xl font-semibold text-darkest-primary"
        >
          Rol no seleccionado
        </h2>
        <p className="text-sm text-primary-dark/60">
          Tu rol actual no habilita esta sección.
        </p>
        <p className="text-sm text-primary-dark/60">
          El permiso necesario pertenece a otro de tus roles. Seleccioná la
          vista que lo tenga:
        </p>
      </div>

      {sugeridas.length === 0 ? (
        <p className="text-sm text-primary-dark/60">
          No hay otra vista asignada que habilite esta sección.
        </p>
      ) : (
        <div className="w-full max-w-md space-y-3">
          <div className="relative">
            <p className="mb-1 text-left text-xs font-medium text-primary-dark/60">
              Vista con permiso
            </p>
            <button
              type="button"
              className="hover:bg-primary/5 flex min-h-10 w-full items-center gap-2 rounded-lg border border-border bg-pure-white px-3 py-2 text-sm text-primary-dark shadow-sm transition-colors"
              onClick={() => setAbierto((valor) => !valor)}
              aria-expanded={abierto}
              aria-label={
                elegida
                  ? `Vista: ${etiquetaDeVista(elegida)}. Cambiar vista`
                  : 'Elegir vista con permiso'
              }
            >
              {elegida?.idHospital ? (
                <HospitalLogo
                  logoUrl={elegida.hospitalLogoUrl}
                  nombre={elegida.hospitalNombre ?? elegida.nombre}
                  size="xs"
                  fallback="iniciales"
                />
              ) : (
                <span
                  className="bg-primary/10 inline-flex size-6 shrink-0 items-center justify-center rounded text-primary-dark/80"
                  aria-hidden="true"
                >
                  <Globe className="size-3.5" />
                </span>
              )}
              <span className="line-clamp-2 min-w-0 flex-1 text-left font-medium break-words">
                {elegida ? etiquetaDeVista(elegida) : 'Elegí una vista'}
              </span>
              <ChevronDown
                className={`size-4 shrink-0 text-primary-dark/50 transition-transform ${abierto ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
            {abierto ? (
              <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-border bg-pure-white py-1 text-left shadow-lg">
                {sugeridas.map((vista) => {
                  const activa = vista.id === elegida?.id;
                  return (
                    <li key={vista.id}>
                      <button
                        type="button"
                        className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                          activa ? 'bg-primary/10' : 'hover:bg-primary/5'
                        }`}
                        onClick={() => {
                          setSeleccion(vista.id);
                          setAbierto(false);
                        }}
                      >
                        {vista.idHospital ? (
                          <HospitalLogo
                            logoUrl={vista.hospitalLogoUrl}
                            nombre={vista.hospitalNombre ?? vista.nombre}
                            size="xs"
                            fallback="iniciales"
                          />
                        ) : (
                          <Globe
                            className="size-4 shrink-0 text-primary-dark/60"
                            aria-hidden="true"
                          />
                        )}
                        <span className="min-w-0 flex-1 truncate">
                          {etiquetaDeVista(vista)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
          <Button
            variant="secondary"
            className="w-full"
            isDisabled={!elegida}
            onPress={() => {
              if (elegida) cambiarVista(elegida.id);
            }}
          >
            Cambiar a {elegida ? etiquetaDeVista(elegida) : 'la vista'}
          </Button>
        </div>
      )}

      <p className="flex items-center gap-2 text-xs text-primary-dark/50">
        <Building2 className="size-3.5" aria-hidden="true" />
        El alcance se valida en el servidor.
      </p>
    </section>
  );
}
