import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/context/AuthContext';
import type { ApiError } from '@/lib/http';
import { listar as listarHospitales } from '@/services/hospital.service';
import { obtener, listar as listarUsuarios } from '@/services/usuario.service';
import type { Paginado } from '@/types/api';
import type {
  FiltroHospitalEstado,
  Hospital,
  ListarHospitalesResponse,
} from '@/types/hospital';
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
 *
 * Los filtros (`q`/`estado`) los usa la página de Hospitales; sin filtros la
 * query devuelve los hospitales activos (default del server).
 */
export function useHospitales(filtros?: {
  q?: string;
  estado?: FiltroHospitalEstado;
}): {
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
    queryKey: ['hospitales', filtros],
    queryFn: () => listarHospitales(filtros),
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

  // El fallback de sesion conoce solo id y nombre (la ficha del hospital
  // —CUIT, contacto, tolerancia— es del endpoint reservado al SUPER_ADMIN).
  // Los campos ausentes van vacíos: el único consumidor rico es la página de
  // Hospitales, que exige `hospitales.ver` (permiso de SUPER_ADMIN, que entra
  // por la rama de arriba).
  return {
    hospitales: (session?.hospitales ?? []).map((hospital) => ({
      id: hospital.id,
      nombre: hospital.nombre,
      cuit: '',
      logoUrl: '',
      telefono: null,
      email: null,
      direccion: null,
      ciudad: null,
      provincia: null,
      minutosTolerancia: 0,
      fechaBaja: null,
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

export function useUsuarioDetalle(id: string | null, hospitalId: string) {
  return useQuery<UsuarioDetalle, ApiError>({
    queryKey: [USUARIOS_KEY, 'detalle', id, hospitalId],
    queryFn: () => obtener(id as string, hospitalId),
    enabled: Boolean(id) && Boolean(hospitalId),
  });
}
