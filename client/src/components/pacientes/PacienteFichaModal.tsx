import { Modal } from '@/components/ui/Modal';
import { etiquetaSexo, formatearFechaISO } from '@/lib/formatos';
import type { Paciente } from '@/types/paciente';

type Props = {
  /** Paciente seleccionado del listado: la fila ya tiene la ficha completa. */
  paciente: Paciente | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

/**
 * Ficha de solo lectura del paciente. Las acciones (editar, turnos, estudios e
 * historial) viven en el menú de la fila del listado, igual que en usuarios.
 */
export function PacienteFichaModal({ paciente, isOpen, onOpenChange }: Props) {
  if (!paciente) return null;

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="Ficha de paciente"
      description={`${paciente.nombre} ${paciente.apellido} · DNI ${paciente.numeroDocumento.toLocaleString('es-AR')}`}
      cancelLabel="Cerrar"
    >
      <section className="space-y-3 text-sm">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-primary-dark/60">Documento</dt>
            <dd className="font-medium">
              {paciente.numeroDocumento.toLocaleString('es-AR')}
            </dd>
          </div>
          <div>
            <dt className="text-primary-dark/60">Fecha de nacimiento</dt>
            <dd className="font-medium">
              {formatearFechaISO(paciente.fechaNacimiento)}
            </dd>
          </div>
          <div>
            <dt className="text-primary-dark/60">Sexo</dt>
            <dd className="font-medium">{etiquetaSexo(paciente.sexo)}</dd>
          </div>
          <div>
            <dt className="text-primary-dark/60">Obra social</dt>
            <dd className="font-medium">{paciente.obraSocial ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-primary-dark/60">Teléfono</dt>
            <dd className="font-medium">{paciente.telefono ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-primary-dark/60">Email</dt>
            <dd className="font-medium">{paciente.email ?? '—'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-primary-dark/60">Domicilio</dt>
            <dd className="font-medium">{paciente.domicilio ?? '—'}</dd>
          </div>
        </dl>
      </section>
    </Modal>
  );
}
