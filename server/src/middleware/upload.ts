import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import { type RequestHandler } from 'express';
import multer from 'multer';

import { env } from '../env.js';
import { AppError } from '../lib/http-error.js';
import { limpiarTemporales } from '../modules/estudio/estudio.archivos.js';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
const MAX_ARCHIVO_ESTUDIO_BYTES = 20 * 1024 * 1024;
const MAX_ARCHIVOS_POR_CARGA = 10;
const MIMES_ESTUDIO = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_LOGO_BYTES },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'image/png') {
      cb(null, true);
      return;
    }
    cb(
      new AppError(
        400,
        'FORMATO_INVALIDO',
        'El logo debe ser un archivo de imagen PNG.',
      ),
    );
  },
});

const tmpEstudios = path.join(env.estudiosDir, 'tmp');

// La carpeta se crea al primer upload, no al importar el modulo: un volumen
// mal montado no debe tumbar el arranque del server con un crash loop.
let preparacionTemporal: Promise<void> | undefined;
function prepararTemporal(): Promise<void> {
  if (!preparacionTemporal) {
    preparacionTemporal = mkdir(tmpEstudios, { recursive: true })
      .then(() => undefined)
      .catch((error: unknown) => {
        preparacionTemporal = undefined;
        throw error;
      });
  }
  return preparacionTemporal;
}

const uploadEstudioInterno = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      void prepararTemporal()
        .then(() => cb(null, tmpEstudios))
        .catch((error: unknown) => {
          console.error(
            '[upload] no se pudo preparar el directorio temporal de estudios:',
            error,
          );
          cb(
            new AppError(
              503,
              'ALMACENAMIENTO_NO_DISPONIBLE',
              'No se pudo preparar el almacenamiento de los archivos.',
            ),
            tmpEstudios,
          );
        });
    },
    filename: (_req, _file, cb) => cb(null, `tmp-${randomUUID()}`),
  }),
  limits: {
    fileSize: MAX_ARCHIVO_ESTUDIO_BYTES,
    files: MAX_ARCHIVOS_POR_CARGA,
  },
  fileFilter: (_req, file, cb) => {
    if (MIMES_ESTUDIO.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(
      new AppError(
        400,
        'ARCHIVO_TIPO',
        'Solo se permiten archivos PDF, JPG o PNG.',
      ),
    );
  },
});

/**
 * Multipart del logo institucional (campo `logo`, un solo archivo, en memoria).
 * Traduce los errores de multer a `AppError` para que el error-handler no los
 * convierta en 500: tamaño excedido → 413, y el resto del `fileFilter` pasa
 * como `AppError` directo.
 */
export const uploadLogo: RequestHandler = (req, res, next) => {
  upload.single('logo')(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (
      error instanceof multer.MulterError &&
      error.code === 'LIMIT_FILE_SIZE'
    ) {
      next(
        new AppError(
          413,
          'ARCHIVO_DEMASIADO_GRANDE',
          'El logo no puede superar los 2 MB.',
        ),
      );
      return;
    }
    next(error);
  });
};

function mapearErrorMulter(error: unknown): AppError | undefined {
  if (!(error instanceof multer.MulterError)) return undefined;
  if (error.code === 'LIMIT_FILE_SIZE') {
    return new AppError(
      413,
      'ARCHIVO_DEMASIADO_GRANDE',
      'Cada archivo puede pesar hasta 20 MB.',
    );
  }
  if (error.code === 'LIMIT_FILE_COUNT') {
    return new AppError(
      400,
      'ARCHIVOS_DEMASIADOS',
      'Podés subir hasta 10 archivos por estudio.',
    );
  }
  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    return new AppError(
      400,
      'ARCHIVO_CAMPO_INVALIDO',
      'El campo de archivos no es válido.',
    );
  }
  return undefined;
}

/**
 * Archivos de un estudio (campo `archivos`, hasta 10). Se guardan primero en
 * un temporal de disco y el service valida la firma real, mueve al directorio
 * privado y limpia todo si algo falla.
 */
export const uploadEstudios: RequestHandler = (req, res, next) => {
  uploadEstudioInterno.array('archivos', MAX_ARCHIVOS_POR_CARGA)(
    req,
    res,
    (error: unknown) => {
      const archivos = Array.isArray(req.files)
        ? req.files.map((archivo) => ({
            path: archivo.path,
            originalname: archivo.originalname,
            size: archivo.size,
            mimetype: archivo.mimetype,
          }))
        : [];

      if (error) {
        void limpiarTemporales(archivos);
        next(
          mapearErrorMulter(error) ??
            error ??
            new AppError(
              400,
              'CARGA_INVALIDA',
              'No se pudo procesar la carga.',
            ),
        );
        return;
      }

      // Si la validacion del body o el controller fallan, multer ya dejo los
      // temporales en disco. En exito el service los movio al directorio
      // privado, asi que este barrido no encuentra nada.
      const limpiar = () => void limpiarTemporales(archivos);
      res.on('finish', () => {
        if (res.statusCode >= 400) limpiar();
      });
      res.on('close', () => {
        if (!res.writableEnded) limpiar();
      });
      next();
    },
  );
};
