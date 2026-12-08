import type { ActorHospital } from '../../lib/auth-context.js';
import { AppError } from '../../lib/http-error.js';
import { ROLES } from '../rol/rol.constants.js';
import type {
  AuditoriaListada,
  AuditoriaRepository,
  ListarAuditoriaInput,
  RegistroAuditoriaInput,
} from './auditoria.repository.js';

// Ademas de secretos, se redacta el texto clinico y el material de IA: la
// bitacora registra *que* paso, nunca el contenido del paciente ni el prompt.
const CLAVE_SENSIBLE =
  /(password|passwd|contrasena|contraseña|token|secret|authorization|cookie|contenido|base64|observacion|observación|diagnostico|diagnóstico|prompt|respuesta|historial|transcripcion|transcripción|imagen)/i;

function truncar(valor: string, max: number): string {
  return valor.length > max ? `${valor.slice(0, max - 1)}…` : valor;
}

/** Quita secretos y limita el volumen antes de persistir el detalle. */
export function redactarDatos(valor: unknown, profundidad = 0): unknown {
  if (profundidad > 5) return '[recortado]';
  if (typeof valor === 'string') return truncar(valor, 500);
  if (
    valor === null ||
    typeof valor === 'number' ||
    typeof valor === 'boolean'
  ) {
    return valor;
  }
  if (Array.isArray(valor)) {
    return valor
      .slice(0, 50)
      .map((item) => redactarDatos(item, profundidad + 1));
  }
  if (typeof valor === 'object') {
    const resultado: Record<string, unknown> = {};
    for (const [clave, contenido] of Object.entries(valor)) {
      resultado[clave] = CLAVE_SENSIBLE.test(clave)
        ? '[redactado]'
        : redactarDatos(contenido, profundidad + 1);
    }
    return resultado;
  }
  return String(valor);
}

export interface AuditoriaService {
  registrar(
    input: Omit<RegistroAuditoriaInput, 'datos'> & {
      datos?: Record<string, unknown> | null;
    },
  ): Promise<void>;
  listar(
    actor: ActorHospital,
    input: Omit<ListarAuditoriaInput, 'idHospitalScope'>,
  ): Promise<{ filas: AuditoriaListada[]; total: number }>;
  obtener(actor: ActorHospital, id: string): Promise<AuditoriaListada>;
}

function esGlobal(actor: ActorHospital): boolean {
  return (
    actor.rolesGlobal.includes(ROLES.SUPER_ADMIN) ||
    actor.rolesGlobal.includes(ROLES.AUDITOR)
  );
}

export function createAuditoriaService({
  repository,
}: {
  repository: AuditoriaRepository;
}): AuditoriaService {
  return {
    async registrar(input) {
      const datos = input.datos
        ? (redactarDatos(input.datos) as Record<string, unknown>)
        : null;

      await repository.registrar({
        ...input,
        modulo: truncar(input.modulo, 50),
        accion: truncar(input.accion, 50),
        entidad: input.entidad ? truncar(input.entidad, 100) : null,
        idEntidad: input.idEntidad ? truncar(input.idEntidad, 100) : null,
        descripcion: truncar(input.descripcion, 1000),
        rol: input.rol ? truncar(input.rol, 50) : null,
        ip: input.ip ? truncar(input.ip, 64) : null,
        userAgent: input.userAgent ? truncar(input.userAgent, 512) : null,
        datos,
      });
    },

    async listar(actor, input) {
      const global = esGlobal(actor);
      const idHospitalScope = global ? null : actor.idHospitalActivo;
      if (!global && !idHospitalScope) {
        throw new AppError(
          403,
          'HOSPITAL_SIN_ASIGNAR',
          'Tu usuario no tiene un hospital asignado.',
        );
      }
      return repository.listar({ ...input, idHospitalScope });
    },

    async obtener(actor, id) {
      const fila = await repository.obtener(id);
      if (!fila) {
        throw new AppError(
          404,
          'AUDITORIA_NO_ENCONTRADA',
          'El evento de auditoría no existe.',
        );
      }
      if (!esGlobal(actor) && fila.idHospital !== actor.idHospitalActivo) {
        throw new AppError(
          404,
          'AUDITORIA_NO_ENCONTRADA',
          'El evento de auditoría no existe.',
        );
      }
      return fila;
    },
  };
}
