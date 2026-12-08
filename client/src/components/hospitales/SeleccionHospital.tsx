import { Button } from '@heroui/react';
import { Building2 } from 'lucide-react';

import { HospitalLogo } from '@/components/hospitales/HospitalLogo';

type Hospital = { id: string; nombre: string; logoUrl: string | null };

type Props = {
  hospitales: Hospital[];
  isLoading?: boolean;
  onSelect: (id: string) => void;
  titulo?: string;
  descripcion?: string;
};

/** Gate bloqueante para elegir hospital cuando la vista es global. */
export function SeleccionHospital({
  hospitales,
  isLoading = false,
  onSelect,
  titulo = 'Elegí un hospital',
  descripcion = 'Seleccioná el hospital para ver la información de esta sección.',
}: Props) {
  return (
    <section
      aria-labelledby="seleccion-hospital-titulo"
      className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 rounded-2xl border border-border bg-pure-white p-8 text-center shadow-sm"
    >
      <div className="space-y-2">
        <h2
          id="seleccion-hospital-titulo"
          className="text-xl font-semibold text-darkest-primary"
        >
          {titulo}
        </h2>
        <p className="text-sm text-primary-dark/60">{descripcion}</p>
      </div>

      {isLoading ? (
        <p className="text-sm text-primary-dark/60">Cargando hospitales…</p>
      ) : hospitales.length === 0 ? (
        <p className="text-sm text-primary-dark/60">
          No hay hospitales disponibles para seleccionar.
        </p>
      ) : (
        <div className="grid w-full gap-3 sm:grid-cols-2">
          {hospitales.map((hospital) => (
            <Button
              key={hospital.id}
              variant="outline"
              onPress={() => onSelect(hospital.id)}
              className="h-auto min-h-24 w-full justify-start gap-3 px-4 py-3 text-left"
              aria-label={`Seleccionar hospital ${hospital.nombre}`}
            >
              <HospitalLogo
                logoUrl={hospital.logoUrl}
                nombre={hospital.nombre}
                size="sm"
              />
              <span className="min-w-0 truncate text-sm font-semibold">
                {hospital.nombre}
              </span>
            </Button>
          ))}
        </div>
      )}

      <p className="flex items-center gap-2 text-xs text-primary-dark/50">
        <Building2 className="size-3.5" aria-hidden="true" />
        El alcance se valida en el servidor.
      </p>
    </section>
  );
}
