import { Building2, ChevronDown, Globe, Info } from 'lucide-react';
import { useState } from 'react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';

type Hospital = { id: string; nombre: string; logoUrl: string | null };

type Props = {
  hospitales: Hospital[];
  value: string;
  onChange: (idHospital: string) => void;
  isLoading?: boolean;
  /** Vista global (SUPER_ADMIN): permite elegir explícitamente el hospital. */
  esGlobal?: boolean;
  /**
   * Vista acotada a hospital, pero el usuario tiene el mismo rol en otros
   * hospitales: se muestra bloqueado y se sugiere cambiar el contexto.
   */
  puedeCambiarPorContexto?: boolean;
  className?: string;
};

/**
 * Alcance hospitalario visible de la sección. El hospital efectivo ya lo
 * determina el contexto (o el query param en vistas globales); este control lo
 * hace explícito y evita selectores interactivos cuando el rol no permite cambiar.
 */
export function HospitalScopeSelect({
  hospitales,
  value,
  onChange,
  isLoading = false,
  esGlobal = false,
  puedeCambiarPorContexto = false,
  className,
}: Props) {
  const [abierto, setAbierto] = useState(false);

  if (isLoading) {
    return (
      <div className={className}>
        <p className="text-xs font-medium text-primary-dark/60">Hospital</p>
        <p className="mt-1 rounded-lg border border-border bg-pure-white px-3 py-2 text-sm text-primary-dark/60">
          Cargando hospital...
        </p>
      </div>
    );
  }

  const hospital = hospitales.find((item) => item.id === value);

  if (esGlobal) {
    if (hospitales.length === 0) return null;

    return (
      <div className={`relative ${className ?? ''}`}>
        <p className="mb-1 text-xs font-medium text-primary-dark/60">
          Hospital
        </p>
        <button
          type="button"
          className="hover:bg-primary/5 flex min-h-10 w-full items-center gap-2 rounded-lg border border-border bg-pure-white px-3 py-2 text-sm text-primary-dark shadow-sm transition-colors"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          aria-label={
            hospital
              ? `Hospital: ${hospital.nombre}. Cambiar hospital`
              : 'Elegir hospital'
          }
          title={hospital?.nombre ?? 'Elegir hospital'}
        >
          {hospital ? (
            <HospitalLogo
              logoUrl={hospital.logoUrl}
              nombre={hospital.nombre}
              size="xs"
              fallback="iniciales"
            />
          ) : (
            <Building2
              className="size-4 shrink-0 text-primary-dark/60"
              aria-hidden="true"
            />
          )}
          <span className="line-clamp-2 min-w-0 flex-1 text-left font-medium break-words">
            {hospital?.nombre ?? 'Elegí un hospital'}
          </span>
          <ChevronDown
            className={`size-4 shrink-0 text-primary-dark/50 transition-transform ${abierto ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
        {abierto ? (
          <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-border bg-pure-white py-1 shadow-lg">
            {hospitales.map((item) => {
              const activo = item.id === value;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors ${
                      activo ? 'bg-primary/10' : 'hover:bg-primary/5'
                    }`}
                    onClick={() => {
                      onChange(item.id);
                      setAbierto(false);
                    }}
                  >
                    <HospitalLogo
                      logoUrl={item.logoUrl}
                      nombre={item.nombre}
                      size="xs"
                      fallback="iniciales"
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {item.nombre}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    );
  }

  if (!hospital) return null;

  return (
    <div className={className}>
      <p className="mb-1 text-xs font-medium text-primary-dark/60">Hospital</p>
      <div
        className="flex min-h-10 w-full items-center gap-2 rounded-lg border border-border bg-pale-grey/70 px-3 py-2 text-sm text-primary-dark"
        aria-label={`Hospital: ${hospital.nombre}`}
        title={hospital.nombre}
      >
        {hospital.logoUrl !== undefined ? (
          <HospitalLogo
            logoUrl={hospital.logoUrl}
            nombre={hospital.nombre}
            size="xs"
            fallback="iniciales"
          />
        ) : (
          <Building2
            className="size-4 shrink-0 text-primary-dark/60"
            aria-hidden="true"
          />
        )}
        <span className="line-clamp-2 min-w-0 flex-1 font-medium break-words">
          {hospital.nombre}
        </span>
        {esGlobal ? (
          <Globe
            className="size-4 shrink-0 text-primary-dark/50"
            aria-hidden="true"
          />
        ) : null}
      </div>
      {puedeCambiarPorContexto ? (
        <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-4 text-primary-dark/60">
          <Info className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
          <span>
            Limitado a este hospital. Para cambiar, usá el selector de rol del
            encabezado.
          </span>
        </p>
      ) : null}
    </div>
  );
}
