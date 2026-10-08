import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { env } from '../../env.js';
import { AppError } from '../../lib/http-error.js';
import { isUniqueViolation } from '../../lib/pg-error.js';
import type {
  ConfiguracionHospital,
  HospitalBasico,
  HospitalRepository,
} from './hospital.repository.js';
import type {
  ActualizarConfiguracionBody,
  ActualizarHospitalBody,
  CrearHospitalBody,
  ListarHospitalesQuery,
} from './hospital.schemas.js';

// Constraints UNIQUE de la tabla `hospital` (migracion 0000).
const NOMBRE_UNIQUE = 'hospital_nombre_unique';
const CUIT_UNIQUE = 'hospital_cuit_unique';

const SIN_LOGO = 'El hospital no existe o está dado de baja.';

/** Firma mágica de un PNG (`\x89PNG\r\n\x1a\n`). */
function esPng(buffer: Buffer): boolean {
  return (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  );
}

/** Ruta del logo de un hospital según su id (`{id}.png`). */
function rutaLogo(id: string): string {
  return path.join(env.uploadsDir, `${id}.png`);
}

export interface HospitalService {
  listar(
    query: ListarHospitalesQuery,
  ): Promise<{ items: HospitalBasico[]; total: number }>;
  crear(input: CrearHospitalBody): Promise<{ id: string }>;
  actualizar(id: string, input: ActualizarHospitalBody): Promise<void>;
  obtenerConfiguracion(id: string): Promise<ConfiguracionHospital>;
  actualizarConfiguracion(
    id: string,
    input: ActualizarConfiguracionBody,
  ): Promise<void>;
  /** Baja lógica: deja `fecha_baja` seteada. 404 si no existe o ya está de baja. */
  darDeBaja(id: string): Promise<void>;
  /**
   * Alta lógica: limpia `fecha_baja` de un hospital dado de baja. 409 si ya
   * está activo; 404 si no existe.
   */
  reactivar(id: string): Promise<void>;
  /**
   * Guarda el logo como `{id}.png` (reemplaza si existe). 404 si el hospital
   * no está activo; 400 si el buffer no es un PNG.
   */
  guardarLogo(id: string, buffer: Buffer): Promise<void>;
  /** Elimina el logo `{id}.png`. 404 si el hospital no está activo. */
  eliminarLogo(id: string): Promise<void>;
}

/** `409 HOSPITAL_DUPLICADO` cuando el nombre o el CUIT ya existen. */
function errorDuplicado(error: unknown): AppError | undefined {
  if (isUniqueViolation(error, NOMBRE_UNIQUE)) {
    return new AppError(
      409,
      'HOSPITAL_DUPLICADO',
      'Ya existe un hospital con ese nombre.',
    );
  }
  if (isUniqueViolation(error, CUIT_UNIQUE)) {
    return new AppError(
      409,
      'HOSPITAL_DUPLICADO',
      'Ya existe un hospital con ese CUIT.',
    );
  }
  return undefined;
}

export function createHospitalService({
  repository,
}: {
  repository: HospitalRepository;
}): HospitalService {
  return {
    async listar(query) {
      const { pagina, porPagina } = query;
      const offset = (pagina - 1) * porPagina;

      // Para listar hospitales no necesitamos filtrar por rol del actor
      // porque solo SUPER_ADMIN global puede acceder a este endpoint
      const items = await repository.listar({
        q: query.q,
        estado: query.estado,
      });
      const total = items.length;

      // Aplicar paginación en memoria (la lista de hospitales es pequeña)
      const itemsPaginados = items.slice(offset, offset + porPagina);

      return { items: itemsPaginados, total };
    },

    async crear(input) {
      try {
        return await repository.crear(input);
      } catch (error) {
        const duplicado = errorDuplicado(error);
        if (duplicado) {
          throw duplicado;
        }
        throw error;
      }
    },

    async actualizar(id, input) {
      try {
        const actualizado = await repository.actualizar(id, input);
        if (!actualizado) {
          throw new AppError(
            404,
            'HOSPITAL_NO_ENCONTRADO',
            'El hospital no existe o está dado de baja.',
          );
        }
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }
        const duplicado = errorDuplicado(error);
        if (duplicado) {
          throw duplicado;
        }
        throw error;
      }
    },

    async obtenerConfiguracion(id) {
      const configuracion = await repository.obtenerConfiguracion(id);
      if (!configuracion) {
        throw new AppError(
          404,
          'HOSPITAL_NO_ENCONTRADO',
          'El hospital no existe o está dado de baja.',
        );
      }
      return configuracion;
    },

    async actualizarConfiguracion(id, input) {
      const actualizado = await repository.actualizarConfiguracion(id, input);
      if (!actualizado) {
        throw new AppError(
          404,
          'HOSPITAL_NO_ENCONTRADO',
          'El hospital no existe o está dado de baja.',
        );
      }
    },

    async darDeBaja(id) {
      const marcado = await repository.marcarBaja(id);
      if (!marcado) {
        throw new AppError(
          404,
          'HOSPITAL_NO_ENCONTRADO',
          'El hospital no existe o está dado de baja.',
        );
      }
    },

    async reactivar(id) {
      if (await repository.existeActivo(id)) {
        throw new AppError(
          409,
          'HOSPITAL_ACTIVO',
          'El hospital ya está activo.',
        );
      }
      const reactivado = await repository.reactivar(id);
      if (!reactivado) {
        throw new AppError(
          404,
          'HOSPITAL_NO_ENCONTRADO',
          'El hospital no existe.',
        );
      }
    },

    async guardarLogo(id, buffer) {
      if (!(await repository.existeActivo(id))) {
        throw new AppError(404, 'HOSPITAL_NO_ENCONTRADO', SIN_LOGO);
      }
      if (!esPng(buffer)) {
        throw new AppError(
          400,
          'FORMATO_INVALIDO',
          'El logo debe ser un archivo de imagen PNG.',
        );
      }
      const ruta = rutaLogo(id);
      await mkdir(path.dirname(ruta), { recursive: true });
      await writeFile(ruta, buffer);
    },

    async eliminarLogo(id) {
      if (!(await repository.existeActivo(id))) {
        throw new AppError(404, 'HOSPITAL_NO_ENCONTRADO', SIN_LOGO);
      }
      // `force: true` ignora el ENOENT: eliminar un logo inexistente es un no-op.
      await rm(rutaLogo(id), { force: true });
    },
  };
}
