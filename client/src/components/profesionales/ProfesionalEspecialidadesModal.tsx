import { Chip } from '@heroui/react';
import { useState } from 'react';

import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import {
  etiquetaSubtipo,
  type Especialidad,
  type Profesional,
} from '@/types/profesional';

type Props = {
  profesional: Profesional | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Catálogo completo: la modal descarta las ya asignadas. */
  especialidades: Especialidad[];
  isSubmitting?: boolean;
  /** Error del server (p. ej. 400 NO_ES_MEDICO), visible sin perder el modal. */
  errorMessage?: string;
  onAsignar: (idEspecialidad: string) => void;
};

export function ProfesionalEspecialidadesModal({
  profesional,
  isOpen,
  onOpenChange,
  especialidades,
  isSubmitting = false,
  errorMessage,
  onAsignar,
}: Props) {
  const [seleccion, setSeleccion] = useState('');

  if (!profesional) return null;

  const asignadas = new Set(profesional.especialidadIds);
  const disponibles = especialidades.filter(
    (especialidad) => !asignadas.has(especialidad.id),
  );

  const nombres = (id: string): string =>
    especialidades.find((especialidad) => especialidad.id === id)?.nombre ?? id;

  function asignar(idEspecialidad: string) {
    setSeleccion('');
    onAsignar(idEspecialidad);
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`Especialidades de ${profesional.apellido}, ${profesional.nombre}`}
      description={`Tipo registrado: ${etiquetaSubtipo(profesional.tipo)}.`}
    >
      {profesional.tipo === 'medico' ? (
        <div className="space-y-4">
          <section className="space-y-2">
            <h4 className="text-sm font-medium">Asignadas</h4>
            {asignadas.size > 0 ? (
              <div className="flex flex-wrap gap-1">
                {profesional.especialidadIds.map((id) => (
                  <Chip
                    key={id}
                    size="sm"
                    className="bg-primary-dark/5 text-primary-dark"
                  >
                    {nombres(id)}
                  </Chip>
                ))}
              </div>
            ) : (
              <p className="text-sm text-primary-dark/60">
                Sin especialidades asignadas.
              </p>
            )}
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <h4 className="text-sm font-medium">Asignar especialidad</h4>
            {errorMessage ? (
              <p role="alert" className="text-sm text-red-600">
                {errorMessage}
              </p>
            ) : null}
            {disponibles.length === 0 ? (
              <p className="text-sm text-primary-dark/60">
                Ya tiene todas las especialidades del catálogo.
              </p>
            ) : (
              <Select
                name="especialidad"
                label="Especialidad"
                value={seleccion}
                onChange={asignar}
                isDisabled={isSubmitting}
                placeholder="Elegí una especialidad"
                options={disponibles.map((especialidad) => ({
                  value: especialidad.id,
                  label: especialidad.nombre,
                }))}
              />
            )}
          </section>
        </div>
      ) : (
        <p className="text-sm text-primary-dark/60">
          Solo los médicos pueden tener especialidades.
        </p>
      )}
    </Modal>
  );
}
