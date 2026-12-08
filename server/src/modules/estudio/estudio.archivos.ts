import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, open, rename, stat, unlink } from 'node:fs/promises';
import path from 'node:path';

import { env } from '../../env.js';
import { AppError } from '../../lib/http-error.js';

/** Limites funcionales del estudio (acumulados, no por carga). */
export const MAX_ARCHIVOS_ESTUDIO = 10;
export const MAX_BYTES_ARCHIVO = 20 * 1024 * 1024;
export const MAX_BYTES_ESTUDIO = 50 * 1024 * 1024;

const MIMES_PERMITIDOS = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const FIRMAS = [
  {
    mime: 'application/pdf',
    extension: 'pdf',
    bytes: [0x25, 0x50, 0x44, 0x46, 0x2d],
  },
  { mime: 'image/jpeg', extension: 'jpg', bytes: [0xff, 0xd8, 0xff] },
  {
    mime: 'image/png',
    extension: 'png',
    bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
] as const;

/** Archivo que dejo multer en el directorio temporal. */
export type ArchivoSubido = {
  path: string;
  originalname: string;
  size: number;
  mimetype?: string;
};

export type AdjuntoGuardado = {
  clave: string;
  nombreOriginal: string;
  mime: string;
  tamano: number;
};

export interface EstudioArchivos {
  guardar(archivos: ArchivoSubido[]): Promise<AdjuntoGuardado[]>;
  eliminar(claves: string[]): Promise<void>;
  ruta(clave: string): string;
}

function errorArchivo(mensaje: string, code = 'ARCHIVO_INVALIDO'): AppError {
  return new AppError(400, code, mensaje);
}

function extensionDeNombre(nombre: string): string {
  return path.extname(nombre).toLowerCase();
}

function nombreSeguro(nombre: string, extension: string): string {
  // eslint-disable-next-line no-control-regex -- se eliminan caracteres de control del nombre
  const base = path.basename(nombre).replace(/[\u0000-\u001f\u007f]/g, '');
  const limpio = base.trim().slice(0, 255);
  return limpio || `archivo.${extension}`;
}

async function primerosBytes(ruta: string, cantidad: number): Promise<Buffer> {
  const archivo = await open(ruta, 'r');
  try {
    const buffer = Buffer.alloc(cantidad);
    const { bytesRead } = await archivo.read(buffer, 0, cantidad, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await archivo.close();
  }
}

function coincideFirma(bytes: Buffer, firma: readonly number[]): boolean {
  return firma.every((valor, indice) => bytes[indice] === valor);
}

function detectarTipo(bytes: Buffer): (typeof FIRMAS)[number] | undefined {
  return FIRMAS.find((firma) => coincideFirma(bytes, firma.bytes));
}

function validarMimeDeclarado(archivo: ArchivoSubido): void {
  if (archivo.mimetype && !MIMES_PERMITIDOS.has(archivo.mimetype)) {
    throw errorArchivo(
      'Solo se permiten archivos PDF, JPG o PNG.',
      'ARCHIVO_TIPO',
    );
  }
}

async function validarYBorrarTemporal(archivo: ArchivoSubido): Promise<{
  tipo: (typeof FIRMAS)[number];
  nombreOriginal: string;
}> {
  if (archivo.size <= 0) {
    throw errorArchivo('El archivo está vacío.', 'ARCHIVO_VACIO');
  }
  if (archivo.size > MAX_BYTES_ARCHIVO) {
    throw errorArchivo(
      'Cada archivo puede pesar hasta 20 MB.',
      'ARCHIVO_TAMANO',
    );
  }

  validarMimeDeclarado(archivo);

  const bytes = await primerosBytes(archivo.path, 16);
  const tipo = detectarTipo(bytes);
  if (!tipo) {
    throw errorArchivo(
      'El contenido del archivo no corresponde a un PDF, JPG o PNG.',
      'ARCHIVO_TIPO',
    );
  }

  const extension = extensionDeNombre(archivo.originalname);
  const extensionesValidas =
    tipo.mime === 'image/jpeg' ? ['.jpg', '.jpeg'] : [`.${tipo.extension}`];
  if (extension && !extensionesValidas.includes(extension)) {
    throw errorArchivo(
      'La extensión del archivo no coincide con su contenido.',
      'ARCHIVO_TIPO',
    );
  }

  return {
    tipo,
    nombreOriginal: nombreSeguro(archivo.originalname, tipo.extension),
  };
}

async function moverArchivo(origen: string, destino: string): Promise<void> {
  try {
    await rename(origen, destino);
  } catch (error) {
    // En Windows/volumenes distintos `rename` puede fallar entre filesystems.
    if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error;
    await copyFile(origen, destino);
    await unlink(origen);
  }
}

async function eliminarSilencioso(ruta: string): Promise<void> {
  try {
    await unlink(ruta);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export const estudioArchivos: EstudioArchivos = {
  async guardar(archivos) {
    if (archivos.length === 0) return [];

    const revisados: Array<{
      archivo: ArchivoSubido;
      tipo: (typeof FIRMAS)[number];
      nombreOriginal: string;
    }> = [];

    try {
      for (const archivo of archivos) {
        const revisado = await validarYBorrarTemporal(archivo);
        revisados.push({ archivo, ...revisado });
      }
    } catch (error) {
      await Promise.all(
        archivos.map((archivo) => eliminarSilencioso(archivo.path)),
      );
      throw error;
    }

    const total = revisados.reduce((suma, item) => suma + item.archivo.size, 0);
    if (total > MAX_BYTES_ESTUDIO) {
      await Promise.all(
        archivos.map((archivo) => eliminarSilencioso(archivo.path)),
      );
      throw errorArchivo(
        'El estudio no puede superar los 50 MB en total.',
        'ESTUDIO_TAMANO',
      );
    }

    await mkdir(env.estudiosDir, { recursive: true });

    const guardados: AdjuntoGuardado[] = [];
    try {
      for (const { archivo, tipo, nombreOriginal } of revisados) {
        const clave = `${randomUUID()}.${tipo.extension}`;
        await moverArchivo(archivo.path, path.join(env.estudiosDir, clave));
        guardados.push({
          clave,
          nombreOriginal,
          mime: tipo.mime,
          tamano: archivo.size,
        });
      }
    } catch (error) {
      await Promise.all(
        guardados.map((item) =>
          eliminarSilencioso(path.join(env.estudiosDir, item.clave)),
        ),
      );
      await Promise.all(
        archivos.map((archivo) => eliminarSilencioso(archivo.path)),
      );
      throw error;
    }

    return guardados;
  },

  async eliminar(claves) {
    await Promise.all(
      claves.map((clave) =>
        eliminarSilencioso(path.join(env.estudiosDir, clave)),
      ),
    );
  },

  ruta(clave) {
    // Las claves las genera el server; igual se normaliza para que un valor
    // manipulado no pueda salir del directorio privado.
    const ruta = path.resolve(env.estudiosDir, clave);
    const raiz = path.resolve(env.estudiosDir);
    if (!ruta.startsWith(`${raiz}${path.sep}`)) {
      throw errorArchivo('El archivo no existe.', 'ARCHIVO_NO_ENCONTRADO');
    }
    return ruta;
  },
};

/** Limpia temporales que multer pudo dejar si el controller fallo antes de guardar. */
export async function limpiarTemporales(
  archivos: ArchivoSubido[] | undefined,
): Promise<void> {
  if (!archivos?.length) return;
  await Promise.all(
    archivos.map((archivo) => eliminarSilencioso(archivo.path)),
  );
}

export async function tamanoArchivo(ruta: string): Promise<number> {
  const info = await stat(ruta);
  return info.size;
}
