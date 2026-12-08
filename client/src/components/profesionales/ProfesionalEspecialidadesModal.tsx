import { Button, Chip } from '@heroui/react';
import { Plus, X } from 'lucide-react';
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
  onQuitar: (idEspecialidad: string) => void;
};

export function ProfesionalEspecialidadesModal({
  profesional,
  isOpen,
  onOpenChange,
  especialidades,
  isSubmitting = false,
  errorMessage,
  onAsignar,
  onQuitar,
}: Props) {
  const [seleccion, setSeleccion] = useState('');

  if (!profesional) return null;

  const nombreDe = (id: string) =>
    especialidades.find((item) => item.id === id)?.nombre ?? id;
  const asignadas = profesional.especialidadIds;
  const disponibles = especialidades.filter(
    (item) => !asignadas.includes(item.id),
  );

  if (profesional.tipo !== 'medico') {
    return (
      <Modal
        isOpen={isOpen}
        onOpenChange={onOpenChange}
        title="Especialidades"
        description={`${profesional.nombre} ${profesional.apellido} · ${etiquetaSubtipo(profesional.tipo)}`}
        confirmLabel="Cerrar"
      >
        <p className="text-sm text-primary-dark/70">
          Solo los médicos pueden tener especialidades.
        </p>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Especialidades"
      description={`${profesional.nombre} ${profesional.apellido}`}
      isLoading={isSubmitting}
      confirmLabel="Cerrar"
    >
      <div className="space-y-5">
        {errorMessage ? (
          <p role="alert" className="text-sm text-red-600">
            {errorMessage}
          </p>
        ) : null}

        <section className="space-y-2">
          <h3 className="text-sm font-medium">Asignadas</h3>
          {asignadas.length === 0 ? (
            <p className="text-sm text-primary-dark/60">
              No tiene especialidades asignadas.
            </p>
          ) : (
            <ul className="space-y-2">
              {asignadas.map((id) => (
                <li
                  key={id}
                  className="flex items-center justify-between gap-3"
                >
                  <Chip variant="soft">{nombreDe(id)}</Chip>
                  <Button
                    variant="ghost"
                    size="sm"
                    isDisabled={isSubmitting}
                    onPress={() => onQuitar(id)}
                    aria-label={`Quitar especialidad ${nombreDe(id)}`}
                  >
                    <X className="size-4" aria-hidden="true" />
                    Quitar
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-medium">Asignar especialidad</h3>
          {disponibles.length === 0 ? (
            <p className="text-sm text-primary-dark/60">
              Ya tiene todas las especialidades del catálogo.
            </p>
          ) : (
            <>
              <Select
                name="especialidad"
                label="Especialidad"
                value={seleccion}
                onChange={setSeleccion}
                options={[
                  { value: '', label: 'Elegí una especialidad' },
                  ...disponibles.map((item) => ({
                    value: item.id,
                    label: item.nombre,
                  })),
                ]}
              />
              <Button
                variant="primary"
                isDisabled={!seleccion || isSubmitting}
                onPress={() => {
                  onAsignar(seleccion);
                  setSeleccion('');
                }}
              >
                <Plus className="size-4" aria-hidden="true" />
                Asignar
              </Button>
            </>
          )}
        </section>
      </div>
    </Modal>
  );
}
