import { useMutation, useQuery } from '@tanstack/react-query';

import { useAuth } from '@/context/AuthContext';
import { useVista } from '@/context/VistaContextValue';
import type { ApiError } from '@/lib/http';
import { listar as listarHospitales } from '@/services/hospital.service';
import {
  disponibilidad,
  obtener,
  listar as listarUsuarios,
} from '@/services/usuario.service';
import type { Paginado } from '@/types/api';
import type {
  FiltroHospitalEstado,
  Hospital,
  ListarHospitalesResponse,
} from '@/types/hospital';
import type {
  DisponibilidadUsuario,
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
export function useHospitales(
  filtros?: {
    q?: string;
    estado?: FiltroHospitalEstado;
    orden?: string;
    direccion?: 'asc' | 'desc';
  },
  opciones: { enabled?: boolean } = {},
): {
  hospitales: Hospital[];
  isPending: boolean;
  isError: boolean;
  error: ApiError | null;
} {
  const { session } = useAuth();
  const { vistaActiva } = useVista();
  // El endpoint global exige vista activa SUPER_ADMIN global. Un usuario con
  // ese rol pero operando como hospital debe usar solo sus hospitales.
  const esSuperAdminGlobal =
    vistaActiva?.nombre === SUPER_ADMIN && vistaActiva.idHospital === null;
  const enabled = (opciones.enabled ?? true) && esSuperAdminGlobal;

  const query = useQuery<ListarHospitalesResponse, ApiError>({
    queryKey: ['hospitales', filtros],
    queryFn: () => listarHospitales(filtros),
    enabled,
    staleTime: 5 * 60 * 1000,
  });

  if (esSuperAdminGlobal) {
    return {
      hospitales: query.data?.items ?? [],
      isPending: enabled ? query.isPending : false,
      isError: query.isError,
      error: query.error ?? null,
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
      logoUrl: hospital.logoUrl,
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
    error: null,
  };
}

export function useUsuarios(
  query: ListarUsuariosQuery,
  opciones: { enabled?: boolean } = {},
) {
  const enabled = opciones.enabled ?? true;
  const result = useQuery<Paginado<Usuario>, ApiError>({
    queryKey: [USUARIOS_KEY, 'list', query],
    queryFn: () => listarUsuarios(query),
    // `hospitalId` puede faltar solo para el SUPER_ADMIN global.
    enabled,
  });

  return {
    ...result,
    isPending: enabled ? result.isPending : false,
  };
}

export function useUsuarioDetalle(id: string | null, hospitalId?: string) {
  return useQuery<UsuarioDetalle, ApiError>({
    queryKey: [USUARIOS_KEY, 'detail', id, hospitalId ?? null],
    queryFn: () => obtener(id as string, hospitalId),
    enabled: Boolean(id),
  });
}

/** Chequeo DNI-primero: define si hay persona, cuenta o rol previo. */
export function useDisponibilidadUsuario() {
  return useMutation<
    DisponibilidadUsuario,
    ApiError,
    { numeroDocumento: string; hospitalId?: string }
  >({
    mutationFn: ({ numeroDocumento, hospitalId }) =>
      disponibilidad(numeroDocumento, hospitalId),
  });
}
