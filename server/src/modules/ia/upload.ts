import type { RequestHandler } from 'express';
import multer from 'multer';

import { env } from '../../env.js';
import { AppError } from '../../lib/http-error.js';

/**
 * Politica de carga de imagenes para IA.
 *
 * Solo imagenes reales (JPEG, PNG, WEBP), en memoria y con tope de tamano. La
 * firma del archivo se verifica ademas del `mimetype` declarado: el cliente
 * controla el header, no el contenido.
 */

const MIMES_IMAGEN = new Set([
  'image/jpeg',
  // Alias que usan algunos clientes para JPEG; se normaliza antes de comparar.
  'image/jpg',
  'image/png',
  'image/webp',
]);

const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function normalizarMime(mime: string): string {
  return mime === 'image/jpg' ? 'image/jpeg' : mime;
}

export type ImagenValidada = {
  buffer: Buffer;
  mime: string;
  bytes: number;
};

/** Detecta el tipo real por los primeros bytes. `null` si no es una imagen. */
export function detectarMimeImagen(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (buffer.subarray(0, 8).equals(FIRMA_PNG)) return 'image/png';
  const riff = buffer.subarray(0, 4).toString('ascii');
  const webp = buffer.subarray(8, 12).toString('ascii');
  if (riff === 'RIFF' && webp === 'WEBP') return 'image/webp';
  return null;
}

/**
 * Valida el archivo ya subido y devuelve lo que el Hub necesita. Se llama desde
 * el controller, antes de tocar el proveedor.
 */
export function validarImagenSubida(
  archivo: Express.Multer.File | undefined,
): ImagenValidada {
  if (!archivo) {
    throw new AppError(400, 'IMAGEN_FALTANTE', 'Adjuntá una imagen del lote.');
  }
  const detectado = detectarMimeImagen(archivo.buffer);
  if (!detectado || detectado !== normalizarMime(archivo.mimetype)) {
    throw new AppError(
      400,
      'IMAGEN_INVALIDA',
      'El archivo no es una imagen válida.',
    );
  }
  return { buffer: archivo.buffer, mime: detectado, bytes: archivo.size };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.ia.imagenMaxBytes, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (MIMES_IMAGEN.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(
      new AppError(
        400,
        'IMAGEN_TIPO',
        'Solo se permiten imágenes JPG, PNG o WEBP.',
      ),
    );
  },
});

function megabytes(bytes: number): string {
  return String(Math.round((bytes / (1024 * 1024)) * 10) / 10);
}

/** Multipart de una imagen en el campo `imagen`. */
export const uploadImagenIA: RequestHandler = (req, res, next) => {
  upload.single('imagen')(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        next(
          new AppError(
            413,
            'IMAGEN_DEMASIADO_GRANDE',
            `La imagen no puede superar los ${megabytes(env.ia.imagenMaxBytes)} MB.`,
          ),
        );
        return;
      }
      next(
        new AppError(400, 'IMAGEN_INVALIDA', 'No se pudo procesar la imagen.'),
      );
      return;
    }
    next(error);
  });
};
