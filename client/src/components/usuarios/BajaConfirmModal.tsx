import { Modal } from '@/components/ui/Modal';
import type { Usuario } from '@/types/usuario';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  usuario: Usuario | null;
  /** `baja` bloquea el acceso; `reactivar` lo revierte. */
  modo: 'baja' | 'reactivar';
  isSubmitting?: boolean;
  errorMessage?: string;
  onConfirm: () => void;
};

export function BajaConfirmModal({
  isOpen,
  onOpenChange,
  usuario,
  modo,
  isSubmitting = false,
  errorMessage,
  onConfirm,
}: Props) {
  if (!usuario) {
    return null;
  }

  const esBaja = modo === 'baja';
  const nombre = `${usuario.nombre} ${usuario.apellido}`;

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={esBaja ? 'Dar de baja al usuario' : 'Reactivar al usuario'}
      description={
        esBaja
          ? `${nombre} no podrá iniciar sesión hasta que lo reactives.`
          : `${nombre} vuelve a quedar activo con los roles que tenia.`
      }
      isLoading={isSubmitting}
      isError={Boolean(errorMessage)}
      errorMessage={errorMessage}
      confirmLabel={esBaja ? 'Dar de baja' : 'Reactivar'}
      confirmVariant={esBaja ? 'danger-soft' : 'primary'}
      cancelLabel="Cancelar"
      onConfirm={onConfirm}
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-pale-grey p-4">
          <p className="font-medium">{nombre}</p>
          <p className="text-sm text-primary-dark/60">
            {usuario.email ?? 'Sin email'}
          </p>
        </div>

        <p className="text-sm text-primary-dark/70">
          {esBaja
            ? 'La operacion es reversible: desde el listado podes reactivarlo.'
            : 'El usuario recupera el acceso al sistema.'}
        </p>
      </div>
    </Modal>
  );
}
