import { Button, Chip } from '@heroui/react';
import { GraduationCap } from 'lucide-react';
import { useMemo } from 'react';

import { DataTable } from '@/components/ui/DataTable';
import {
  etiquetaSubtipo,
  type Especialidad,
  type Profesional,
} from '@/types/profesional';

type Props = {
  profesionales: Profesional[];
  /** Catálogo para traducir `especialidadIds` a nombres (chip de la tabla). */
  especialidades: Especialidad[];
  isLoading: boolean;
  isError: boolean;
  onRetry?: () => void;
  /** Sin `profesionales.gestionar` no se muestran las acciones por fila. */
  puedeGestionar: boolean;
  onGestionarEspecialidades: (profesional: Profesional) => void;
  className?: string;
};

export function ProfesionalesTable({
  profesionales,
  especialidades,
  isLoading,
  isError,
  onRetry,
  puedeGestionar,
  onGestionarEspecialidades,
  className,
}: Props) {
  const nombres = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const especialidad of especialidades) {
      mapa.set(especialidad.id, especialidad.nombre);
    }
    return mapa;
  }, [especialidades]);

  const columnas = [
    {
      key: 'profesional',
      header: 'Profesional',
      render: (profesional: Profesional) => (
        <div className="min-w-44">
          <p className="font-medium">
            {profesional.apellido}, {profesional.nombre}
          </p>
          <p className="text-xs text-primary-dark/60">
            {profesional.especialidadIds.length > 0
              ? `${profesional.especialidadIds.length} especialidad${profesional.especialidadIds.length === 1 ? '' : 'es'}`
              : 'Sin especialidades'}
          </p>
        </div>
      ),
    },
    {
      key: 'tipo',
      header: 'Tipo',
      render: (profesional: Profesional) => (
        <Chip size="sm" variant="soft">
          {etiquetaSubtipo(profesional.tipo)}
        </Chip>
      ),
    },
    {
      key: 'especialidades',
      header: 'Especialidades',
      render: (profesional: Profesional) =>
        profesional.especialidadIds.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {profesional.especialidadIds.map((id) => (
              <Chip
                key={id}
                size="sm"
                className="bg-primary-dark/5 text-primary-dark"
              >
                {nombres.get(id) ?? '—'}
              </Chip>
            ))}
          </div>
        ) : (
          <p className="text-sm text-primary-dark/60">—</p>
        ),
    },
  ];

  return (
    <DataTable<Profesional>
      className={className}
      ariaLabel="Listado de profesionales"
      columns={columnas}
      items={profesionales}
      rowKey={(profesional) => profesional.idPersona}
      isLoading={isLoading}
      isError={isError}
      isEmpty={profesionales.length === 0}
      emptyMessage="No hay profesionales que coincidan."
      errorMessage="No se pudo cargar el listado de profesionales."
      onRetry={onRetry}
      {...(puedeGestionar
        ? {
            actions: {
              header: 'Acciones',
              render: (profesional: Profesional) =>
                profesional.tipo === 'medico' ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onPress={() => onGestionarEspecialidades(profesional)}
                    aria-label={`Editar especialidades de ${profesional.apellido}, ${profesional.nombre}`}
                  >
                    <GraduationCap className="size-4" aria-hidden="true" />
                    Especialidades
                  </Button>
                ) : null,
            },
          }
        : {})}
    />
  );
}
