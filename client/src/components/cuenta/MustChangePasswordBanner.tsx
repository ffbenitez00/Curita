import { Alert, Button } from '@heroui/react';
import { ShieldAlert } from 'lucide-react';

type Props = {
  /** Lleva a la pestana de Seguridad. Si no se pasa, el aviso queda sin accion. */
  onIrASeguridad?: () => void;
  className?: string;
};

/**
 * Recordatorio de `must_change_password`. No se puede descartar: la unica forma
 * de que desaparezca es completar `PATCH /auth/password`, que el server aplica
 * sobre el mismo usuario y el cliente refleja al invalidar `['auth','me']`.
 */
export function MustChangePasswordBanner({ onIrASeguridad, className }: Props) {
  return (
    <Alert status="warning" className={className}>
      <Alert.Indicator>
        <ShieldAlert className="size-5" aria-hidden="true" />
      </Alert.Indicator>
      <Alert.Content>
        <Alert.Title>Tenés que cambiar tu contraseña</Alert.Title>
        <Alert.Description>
          Es obligatorio cambiar tu contraseña inicial. Hacé click en la pestaña
          Seguridad.
        </Alert.Description>
      </Alert.Content>
      {onIrASeguridad ? (
        <Button variant="primary" size="sm" onPress={onIrASeguridad}>
          Ir a Seguridad
        </Button>
      ) : null}
    </Alert>
  );
}
