import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/context/AuthContext';
import type { ApiError } from '@/lib/http';
import { listar as listarHospitales } from '@/services/hospital.service';
import {
  obtener,
  listar as listarUsuarios,
} from '@/services/usuario.service';
import type { Paginado } from '@/types/api';
import type { Hospital, ListarHospitalesResponse } from '@/types/hospital';
import type {
  ListarUsuariosQuery,
  Usuario,
  UsuarioDetalle,
} from '@/types/usuario';

export const USUARIOS_KEY = 'usuarios';

const SUPER_ADMIN = 'SUPER_ADMIN';

/**
 * Catalogo de hospitales del selector de ambito.
 *
 * `GET /hospitales` esta reservado al SUPER_ADMIN global, asi que el resto de
 * los roles (HOSPITAL_ADMIN, MEDICO, ...) toma los hospitales de su sesion,
 * que es exactamente el conjunto sobre el que puede operar.
 */
export function useHospitales(): {
  hospitales: Hospital[];
  isPending: boolean;
  isError: boolean;
} {
  const { session } = useAuth();
  const esSuperAdminGlobal =
    session?.roles.some(
      (rol) => rol.nombre === SUPER_ADMIN && rol.idHospital === null,
    ) ?? false;

  const query = useQuery<ListarHospitalesResponse, ApiError>({
    queryKey: ['hospitales'],
    queryFn: listarHospitales,
    enabled: esSuperAdminGlobal,
    staleTime: 5 * 60 * 1000,
  });

  if (esSuperAdminGlobal) {
    return {
      hospitales: query.data?.items ?? [],
      isPending: query.isPending,
      isError: query.isError,
    };
  }

  return {
    hospitales: (session?.hospitales ?? []).map((hospital) => ({
      id: hospital.id,
      nombre: hospital.nombre,
    })),
    isPending: false,
    isError: false,
  };
}

export function useUsuarios(query: ListarUsuariosQuery) {
  return useQuery<Paginado<Usuario>, ApiError>({
    queryKey: [USUARIOS_KEY, query],
    queryFn: () => listarUsuarios(query),
    enabled: Boolean(query.hospitalId),
  });
}

export function useUsuarioDetalle(
  id: string | null,
  hospitalId: string,
) {
  return useQuery<UsuarioDetalle, ApiError>({
    queryKey: [USUARIOS_KEY, 'detalle', id, hospitalId],
    queryFn: () => obtener(id as string, hospitalId),
    enabled: Boolean(id) && Boolean(hospitalId),
  });
}