import { Input } from '@heroui/react';
import { useState } from 'react';

import { FormField } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ApiError } from '@/lib/http';
import { agregarPaciente } from '@/services/auth.service';

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

/**
 * Alta autoservicio del rol PACIENTE para una cuenta ya autenticada. El DNI
 * viene de la sesión (el backend vuelve a verificarlo) y no es editable; el
 * modal es la segunda verificación de la decisión de crear la ficha.
 */
export function RegistrarPacienteModal({ isOpen, onOpenChange }: Props) {
  const { session, refreshSession } = useAuth();
  const { showToast } = useToast();
  const [documento, setDocumento] = useState('');
  const [confirmado, setConfirmado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const dniSesion = session?.persona.numeroDocumento ?? null;
  const esPaciente =
    session?.roles.some((rol) => rol.nombre === 'PACIENTE') ?? false;
  const valor = dniSesion !== null ? String(dniSesion) : documento;

  if (!session || esPaciente) return null;

  function cambiarApertura(abierto: boolean) {
    if (!abierto) {
      setConfirmado(false);
      setError(null);
    }
    onOpenChange(abierto);
  }

  function cambiarDocumento(valorNuevo: string) {
    setDocumento(valorNuevo);
    setError(null);
  }

  async function confirmar() {
    if (!/^\d+$/.test(valor.trim())) {
      setError('Ingresá un documento válido.');
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await agregarPaciente(valor.trim());
      await refreshSession();
      showToast({
        type: 'success',
        title: 'Rol de paciente agregado',
        description: 'Ya podés usar los servicios de Mi salud.',
      });
      onOpenChange(false);
    } catch (error_) {
      setError(
        error_ instanceof ApiError
          ? error_.message
          : 'No se pudo agregar el rol de paciente. Intentá de nuevo.',
      );
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={cambiarApertura}
      title="Crear tu usuario de paciente"
      description="Antes de continuar, confirmá que querés crear tu ficha de paciente."
      isLoading={enviando}
      isError={Boolean(error)}
      onConfirm={() => void confirmar()}
      confirmLabel="Crear usuario de paciente"
      confirmDisabled={!valor.trim() || !confirmado}
      errorMessage={error ?? undefined}
    >
      <div className="space-y-3">
        <div className="rounded-lg border border-border bg-pale-grey/60 p-3 text-sm text-primary-dark/70">
          Se va a crear tu usuario de paciente con el documento de tu cuenta. No
          vamos a pedirte tus datos de nuevamente.
        </div>
        <FormField
          name="numeroDocumento"
          label="Documento de tu cuenta"
          isRequired
        >
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            value={valor}
            onChange={(evento) => cambiarDocumento(evento.target.value)}
            disabled={dniSesion !== null}
          />
        </FormField>
        <label className="flex items-start gap-2 text-sm text-primary-dark/80">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-primary-dark"
            checked={confirmado}
            onChange={(evento) => setConfirmado(evento.target.checked)}
          />
          <span>
            Confirmo que quiero crear mi usuario de paciente con este documento.
          </span>
        </label>
      </div>
    </Modal>
  );
}
