import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { errorHandler } from '../src/middleware/error-handler.js';
import {
  detectarMimeImagen,
  uploadImagenIA,
  validarImagenSubida,
} from '../src/modules/ia/upload.js';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(24),
]);
const JPEG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(24),
]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF', 'ascii'),
  Buffer.from([0x00, 0x00, 0x00, 0x00]),
  Buffer.from('WEBP', 'ascii'),
  Buffer.alloc(8),
]);

function app() {
  const servidor = express();
  servidor.post('/imagen', uploadImagenIA, (req, res) => {
    const validada = validarImagenSubida(req.file);
    res.json({ mime: validada.mime, bytes: validada.bytes });
  });
  servidor.use(errorHandler);
  return servidor;
}

describe('detectarMimeImagen', () => {
  it('reconoce PNG, JPEG y WEBP por su firma', () => {
    expect(detectarMimeImagen(PNG)).toBe('image/png');
    expect(detectarMimeImagen(JPEG)).toBe('image/jpeg');
    expect(detectarMimeImagen(WEBP)).toBe('image/webp');
  });

  it('descarta contenido que no es imagen', () => {
    expect(detectarMimeImagen(Buffer.from('%PDF-1.7 contenido'))).toBeNull();
    expect(detectarMimeImagen(Buffer.from([0x01, 0x02]))).toBeNull();
  });
});

describe('validarImagenSubida', () => {
  it('exige el archivo', () => {
    expect(() => validarImagenSubida(undefined)).toThrowError(
      /Adjuntá una imagen/,
    );
  });

  it('rechaza cuando la firma no coincide con el mime declarado', () => {
    expect(() =>
      validarImagenSubida({
        buffer: PNG,
        mimetype: 'image/jpeg',
        size: PNG.length,
      } as Express.Multer.File),
    ).toThrowError(/no es una imagen válida/);
  });

  it('devuelve mime y tamano de una imagen valida', () => {
    const validada = validarImagenSubida({
      buffer: PNG,
      mimetype: 'image/png',
      size: PNG.length,
    } as Express.Multer.File);

    expect(validada).toEqual({
      buffer: PNG,
      mime: 'image/png',
      bytes: PNG.length,
    });
  });

  it('acepta el alias image/jpg para JPEG y lo normaliza', () => {
    const validada = validarImagenSubida({
      buffer: JPEG,
      mimetype: 'image/jpg',
      size: JPEG.length,
    } as Express.Multer.File);

    expect(validada.mime).toBe('image/jpeg');
  });
});

describe('uploadImagenIA', () => {
  it('acepta una imagen valida', async () => {
    const respuesta = await request(app())
      .post('/imagen')
      .attach('imagen', PNG, {
        filename: 'lote.png',
        contentType: 'image/png',
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.mime).toBe('image/png');
  });

  it('rechaza un PDF', async () => {
    const respuesta = await request(app())
      .post('/imagen')
      .attach('imagen', Buffer.from('%PDF-1.7'), {
        filename: 'lote.pdf',
        contentType: 'application/pdf',
      });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.error.code).toBe('IMAGEN_TIPO');
  });

  it('rechaza una imagen que supera el tope', async () => {
    const grande = Buffer.concat([PNG, Buffer.alloc(9 * 1024 * 1024)]);

    const respuesta = await request(app())
      .post('/imagen')
      .attach('imagen', grande, {
        filename: 'grande.png',
        contentType: 'image/png',
      });

    expect(respuesta.status).toBe(413);
    expect(respuesta.body.error.code).toBe('IMAGEN_DEMASIADO_GRANDE');
  });
});
