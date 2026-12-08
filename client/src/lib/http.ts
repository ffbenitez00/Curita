import { getToken } from '@/lib/auth-token';
import { leerRolActivo } from '@/lib/rol-activo';
import type { ApiErrorBody, ApiErrorDetail } from '@/types/api';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ApiErrorDetail[];

  constructor(
    status: number,
    code: string,
    message: string,
    details: ApiErrorDetail[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function construirHeaders(init: RequestInit): Record<string, string> {
  const token = getToken();
  const esFormData = init.body instanceof FormData;
  const headers: Record<string, string> = {
    // Para `FormData` el browser arma el `Content-Type` con su `boundary`; si
    // lo fijamos acá el server no puede partir el multipart.
    ...(esFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  // El server autoriza por la vista activa (rol + hospital), no por el token:
  // el JWT solo lleva `sub`. Sin rol activo los middlewares de permiso
  // responden 403 ROL_NO_SELECCIONADO.
  const rolActivo = leerRolActivo();
  if (rolActivo) {
    headers['X-Rol-Activo'] = rolActivo;
  }
  return headers;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: construirHeaders(init),
  });

  // Los endpoints de mutacion responden 204: no hay body que parsear.
  if (response.status === 204) {
    return undefined as T;
  }

  const body = (await response.json()) as T | ApiErrorBody;

  if (!response.ok) {
    const error = (body as ApiErrorBody).error;
    throw new ApiError(
      response.status,
      error?.code ?? 'INTERNAL_ERROR',
      error?.message ?? 'No se pudo completar la operación.',
      error?.details ?? [],
    );
  }

  return body as T;
}

/**
 * Descarga autenticada de un archivo privado. El endpoint responde binario, no
 * JSON: el error (si lo hay) se parsea aparte para no convertirlo en un blob.
 */
export async function apiDownload(path: string): Promise<Blob> {
  const init: RequestInit = { method: 'GET' };
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: construirHeaders(init),
  });

  if (!response.ok) {
    let body: ApiErrorBody | undefined;
    try {
      body = (await response.json()) as ApiErrorBody;
    } catch {
      body = undefined;
    }
    const error = body?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'INTERNAL_ERROR',
      error?.message ?? 'No se pudo descargar el archivo.',
      error?.details ?? [],
    );
  }

  return response.blob();
}
