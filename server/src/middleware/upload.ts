import { type RequestHandler } from 'express';
import multer from 'multer';

import { AppError } from '../lib/http-error.js';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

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
