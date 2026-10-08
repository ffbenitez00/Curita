import { Modal } from '@/components/ui/Modal';
import { etiquetaSexo, formatearFechaISO } from '@/lib/formatos';
import type { Paciente } from '@/types/paciente';

type Props = {
  /** Paciente seleccionado del listado: la fila ya tiene la ficha completa. */
  paciente: Paciente | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

function Fila({ campo, valor }: { campo: string; valor: string }) {
  return (
    <div className="grid grid-cols-[10rem_1fr] gap-3 py-1.5">
      <dt className="text-sm text-primary-dark/60">{campo}</dt>
      <dd className="text-sm font-medium text-primary-dark">{valor}</dd>
    </div>
  );
}

export function PacienteFichaModal({ paciente, isOpen, onOpenChange }: Props) {
  if (!paciente) return null;

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`${paciente.apellido}, ${paciente.nombre}`}
      description="Ficha del paciente."
    >
      <dl className="divide-y divide-border">
        <Fila
          campo="Documento"
          valor={paciente.numeroDocumento.toLocaleString('es-AR')}
        />
        <Fila
          campo="Fecha de nacimiento"
          valor={formatearFechaISO(paciente.fechaNacimiento)}
        />
        <Fila campo="Sexo" valor={etiquetaSexo(paciente.sexo)} />
        <Fila campo="Obra social" valor={paciente.obraSocial ?? 'Sin dato'} />
        <Fila campo="Teléfono" valor={paciente.telefono ?? 'Sin dato'} />
        <Fila campo="Email" valor={paciente.email ?? 'Sin dato'} />
        <Fila campo="Domicilio" valor={paciente.domicilio ?? 'Sin dato'} />
      </dl>
    </Modal>
  );
}
