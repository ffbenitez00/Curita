import { Button, Dropdown } from '@heroui/react';
import {
  Check,
  ChevronDown,
  Globe,
  Loader2,
  TriangleAlert,
} from 'lucide-react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';
import { useVista } from '@/context';
import { etiquetaDeVista } from '@/lib/vista-utils';

type Props = {
  className?: string;
  /** Oculta el texto del disparador; el menú conserva las etiquetas. */
  compacto?: boolean;
};

function IconoVista({
  idHospital,
  logoUrl,
  nombre,
}: {
  idHospital: string | null;
  logoUrl: string | null;
  nombre: string;
}) {
  if (idHospital) {
    return (
      <HospitalLogo
        logoUrl={logoUrl}
        nombre={nombre}
        size="sm"
        fallback="iniciales"
      />
    );
  }
  return (
    <span
      className="bg-primary/10 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-primary-dark/80"
      aria-hidden="true"
    >
      <Globe className="size-4" />
    </span>
  );
}

/**
 * Contexto activo del dashboard.
 *
 * Siempre se muestra como selector: con varias asignaciones permite cambiar;
 * con una sola, abre el menú para que el texto completo sea legible aunque el
 * encabezado lo recorte por ancho de pantalla.
 *
 * La tarjeta y el dropdown son solo representación: el backend valida la
 * asignación real en cada request (`X-Rol-Activo`).
 */
export function VistaSelector({ className, compacto = false }: Props) {
  const { vistas, vistaActiva, cambiando, errorCambio, cambiarVista } =
    useVista();

  const envoltura = ['flex min-w-0 items-center gap-2', className]
    .filter(Boolean)
    .join(' ');

  if (vistas.length === 0) {
    const etiqueta = 'Sin contexto asignado';
    return (
      <div
        className={`${envoltura} rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5`}
        aria-label={etiqueta}
        title={etiqueta}
      >
        <TriangleAlert
          className="size-4 shrink-0 text-amber-700"
          aria-hidden="true"
        />
        {compacto ? (
          <span className="sr-only">{etiqueta}</span>
        ) : (
          <span className="max-w-[min(20rem,35vw)] truncate text-sm font-medium text-amber-900">
            {etiqueta}
          </span>
        )}
      </div>
    );
  }

  const etiquetaActiva = vistaActiva
    ? etiquetaDeVista(vistaActiva)
    : 'Seleccioná tu contexto';
  const unaSola = vistas.length === 1;

  return (
    <div className={envoltura}>
      <Dropdown>
        <Button
          variant="ghost"
          size="sm"
          className={`max-w-full min-w-0 gap-2 px-3 py-1.5 ${
            vistaActiva
              ? ''
              : 'border border-amber-300 bg-amber-50 text-amber-900'
          }`}
          isDisabled={cambiando}
          aria-busy={cambiando}
          aria-label={
            vistaActiva
              ? `Contexto activo: ${etiquetaActiva}`
              : 'Seleccioná tu contexto de trabajo'
          }
        >
          {cambiando ? (
            <Loader2
              className="size-4 shrink-0 animate-spin text-primary-dark/70"
              aria-hidden="true"
            />
          ) : vistaActiva ? (
            <IconoVista
              idHospital={vistaActiva.idHospital}
              logoUrl={vistaActiva.hospitalLogoUrl}
              nombre={vistaActiva.hospitalNombre ?? vistaActiva.nombre}
            />
          ) : (
            <span
              className="bg-primary/10 inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-primary-dark/80"
              aria-hidden="true"
            >
              <Globe className="size-4" />
            </span>
          )}
          {compacto ? (
            <span className="sr-only">{etiquetaActiva}</span>
          ) : (
            <span className="max-w-[min(24rem,38vw)] min-w-0 truncate text-left text-sm font-medium">
              {etiquetaActiva}
            </span>
          )}
          <ChevronDown
            className="size-4 shrink-0 text-primary-dark/60"
            aria-hidden="true"
          />
        </Button>
        <Dropdown.Popover className="max-w-[min(28rem,calc(100vw-2rem))] min-w-72">
          <Dropdown.Menu
            onAction={(key) => {
              if (unaSola) return;
              void cambiarVista(String(key));
            }}
            aria-label={
              unaSola ? 'Contexto activo' : 'Cambiar de contexto de trabajo'
            }
          >
            {vistas.map((vista) => {
              const etiqueta = etiquetaDeVista(vista);
              const activa = vista.id === vistaActiva?.id;
              return (
                <Dropdown.Item
                  key={vista.id}
                  id={vista.id}
                  textValue={etiqueta}
                  className="items-start gap-3 py-2"
                >
                  <IconoVista
                    idHospital={vista.idHospital}
                    logoUrl={vista.hospitalLogoUrl}
                    nombre={vista.hospitalNombre ?? vista.nombre}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-darkest-primary">
                      {vista.nombre}
                    </span>
                    <span className="block text-xs text-primary-dark/60">
                      {vista.idHospital
                        ? (vista.hospitalNombre ?? 'Hospital')
                        : 'Acceso global'}
                    </span>
                  </span>
                  {activa ? (
                    <Check
                      className="mt-1 size-4 shrink-0 text-primary-dark"
                      aria-hidden="true"
                    />
                  ) : (
                    <span className="size-4 shrink-0" aria-hidden="true" />
                  )}
                </Dropdown.Item>
              );
            })}
          </Dropdown.Menu>
        </Dropdown.Popover>
      </Dropdown>

      {errorCambio && !compacto ? (
        <span role="alert" className="max-w-48 text-xs text-red-600">
          {errorCambio}
        </span>
      ) : null}
    </div>
  );
}
