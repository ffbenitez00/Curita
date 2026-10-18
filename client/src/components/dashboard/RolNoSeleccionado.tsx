import { Button, Card } from '@heroui/react';
import { useMemo } from 'react';

import { useVista } from '@/context';
import type { Vista } from '@/context/VistaContextValue';
import { etiquetaDeVista } from '@/lib/vista-utils';

type Props = {
  /**
   * idVistas de los roles que habilitan la sección (mismo formato del header
   * `X-Rol-Activo`). Llegan del guard `RequirePermiso` (que los arma desde la
   * sesión) o, en una mutación, del `details.rolSugerido` del server.
   */
  rolesSugeridos: string[];
};

/**
 * Banner en-ruta de "rol no seleccionado": la vista activa no cubre la sección
 * pero otro rol asignado sí. Ofrece el CTA "Cambiar a `<rol>`" por cada vista
 * sugerida, reusando el mismo `cambiarVista` del selector del header.
 */
export function RolNoSeleccionado({ rolesSugeridos }: Props) {
  const { vistas, cambiarVista } = useVista();

  const sugeridas = useMemo(
    () =>
      rolesSugeridos
        .map((id) => vistas.find((vista) => vista.id === id))
        .filter((vista): vista is Vista => Boolean(vista)),
    [rolesSugeridos, vistas],
  );

  return (
    <div className="mx-auto w-full max-w-xl">
      <Card>
        <Card.Header>
          <Card.Title>Rol no seleccionado</Card.Title>
          <Card.Description>
            Tu rol actual no habilita esta sección.
          </Card.Description>
        </Card.Header>
        <Card.Content className="space-y-4">
          <p className="text-sm text-gray-600">
            El permiso necesario pertenece a otro de tus roles. Seleccioná la
            vista que lo tenga:
          </p>
          <div className="flex flex-wrap gap-2">
            {sugeridas.map((vista) => (
              <Button
                key={vista.id}
                variant="primary"
                onPress={() => cambiarVista(vista.id)}
              >
                Cambiar a {etiquetaDeVista(vista)}
              </Button>
            ))}
          </div>
        </Card.Content>
      </Card>
    </div>
  );
}
