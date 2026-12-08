import { Button, Spinner } from '@heroui/react';

import type { AccessData, PersonalData } from '@/types/auth';

type Props = {
  personal: PersonalData;
  access: AccessData;
  isSubmitting: boolean;
  onBack: () => void;
  onConfirm: () => void;
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-gray-200 py-2 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

export function ConfirmationStep({
  personal,
  access,
  isSubmitting,
  onBack,
  onConfirm,
}: Props) {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Revisá tus datos</h2>
      <div>
        <Row label="Nombre" value={personal.nombre} />
        <Row label="Apellido" value={personal.apellido} />
        <Row label="Número de documento" value={personal.numeroDocumento} />
        <Row label="Fecha de nacimiento" value={personal.fechaNacimiento} />
        <Row label="Sexo" value={personal.sexo} />
        <Row label="Teléfono" value={personal.telefono} />
        <Row label="Domicilio" value={personal.domicilio} />
        <Row label="Correo electrónico" value={access.email} />
      </div>
      <div className="flex gap-3">
        <Button
          variant="ghost"
          className="w-full"
          isDisabled={isSubmitting}
          onPress={onBack}
        >
          Volver
        </Button>
        <Button
          variant="primary"
          className="w-full"
          isDisabled={isSubmitting}
          onPress={onConfirm}
        >
          {isSubmitting ? (
            <>
              <Spinner size="sm" color="current" />
              Registrando…
            </>
          ) : (
            'Confirmar registro'
          )}
        </Button>
      </div>
    </div>
  );
}
