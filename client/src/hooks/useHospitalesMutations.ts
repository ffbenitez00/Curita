import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/context/ToastContext';
import { toastDeError } from '@/lib/toast-errores';
import type { ApiError } from '@/lib/http';
import {
  actualizar,
  crear,
  darDeBaja,
  eliminarLogo,
  reactivar,
  subirLogo,
} from '@/services/hospital.service';
import type {
  CrearHospitalRequest,
  EditarHospitalRequest,
} from '@/types/hospital';

/** La query de hospitales vive en `useUsuarios.useHospitales` (`['hospitales']`). */
export const HOSPITALES_KEY = 'hospitales';

/**
 * Altas y ediciones del catálogo de hospitales. La lectura comparte la query
 * del selector de ámbito: `['hospitales']` + `porPagina=100`.
 */
export function useHospitalesMutations() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const onOk = (
    titulo: string,
    exito: string,
    fallo: string,
    invalidaSesion = false,
  ) => ({
    onSuccess: () => {
      showToast({ type: 'success', title: titulo, description: exito });
      const invalidaciones = [
        queryClient.invalidateQueries({ queryKey: [HOSPITALES_KEY] }),
      ];
      if (invalidaSesion) {
        // El logo también vive en la sesión (header y selector de contexto).
        invalidaciones.push(
          queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
        );
      }
      return Promise.all(invalidaciones);
    },
    onError: (error: ApiError) => {
      showToast(toastDeError(fallo, error));
    },
  });

  const crear_ = useMutation({
    mutationFn: (payload: CrearHospitalRequest) => crear(payload),
    ...onOk(
      'Hospital creado',
      'Ya figura en el listado.',
      'No se pudo crear el hospital',
    ),
  });

  const actualizar_ = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: EditarHospitalRequest;
    }) => actualizar(id, payload),
    ...onOk(
      'Hospital actualizado',
      'Los cambios quedaron guardados.',
      'No se pudo actualizar el hospital',
    ),
  });

  const baja_ = useMutation({
    mutationFn: (id: string) => darDeBaja(id),
    ...onOk(
      'Hospital dado de baja',
      'Dejó de aparecer en los listados.',
      'No se pudo dar de baja el hospital',
    ),
  });

  const reactivar_ = useMutation({
    mutationFn: (id: string) => reactivar(id),
    ...onOk(
      'Hospital reactivado',
      'Volvió a estar activo en el sistema.',
      'No se pudo reactivar el hospital',
    ),
  });

  const subirLogo_ = useMutation({
    mutationFn: ({ id, archivo }: { id: string; archivo: File }) =>
      subirLogo(id, archivo),
    ...onOk(
      'Logo actualizado',
      'El hospital ya usa su nuevo logo.',
      'No se pudo subir el logo',
      true,
    ),
  });

  const quitarLogo_ = useMutation({
    mutationFn: (id: string) => eliminarLogo(id),
    ...onOk(
      'Logo quitado',
      'El hospital vuelve al fallback por vista.',
      'No se pudo quitar el logo',
      true,
    ),
  });

  return {
    crear: crear_,
    actualizar: actualizar_,
    baja: baja_,
    reactivar: reactivar_,
    subirLogo: subirLogo_,
    quitarLogo: quitarLogo_,
  };
}
