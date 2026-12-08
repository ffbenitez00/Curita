import { z } from 'zod';

import { cuitValido, normalizarCuit } from '../../lib/cuit.js';

/** Columnas ordenables del listado de hospitales. */
export const ORDEN_HOSPITALES = [
  'logo',
  'nombre',
  'cuit',
  'contacto',
  'direccion',
  'tolerancia',
  'estado',
] as const;

export const listarHospitalesQuerySchema = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
  orden: z.enum(ORDEN_HOSPITALES).optional(),
  direccion: z.enum(['asc', 'desc']).optional(),
  /**
   * Filtro de texto libre: coincide (sin distinguir mayúsculas/minúsculas) con
   * el nombre o el CUIT del hospital. Ausente o vacío = sin filtro.
   */
  q: z.string().trim().max(100).optional(),
  /**
   * Estado del hospital en el listado: `activos` (default, comportamiento
   * histórico), `baja` (solo dados de baja) o `todos`.
   */
  estado: z.enum(['activos', 'baja', 'todos']).default('activos'),
});

export const hospitalIdParamsSchema = z.object({ id: z.uuid() });

/**
 * CUIT con forma canónica al persistir: 11 dígitos sin guiones. Acepta la
 * entrada con o sin máscara (`30-64123789-4` o `30641237894`) y valida el
 * dígito verificador (módulo 11) antes de normalizar.
 */
export const cuitSchema = z
  .string({ message: 'Ingresá el CUIT del hospital.' })
  .trim()
  .min(1, { message: 'Ingresá el CUIT del hospital.' })
  .max(13, { message: 'Máximo 13 caracteres.' })
  .superRefine((valor, ctx) => {
    if (!cuitValido(valor)) {
      ctx.addIssue({
        code: 'custom',
        message: 'El CUIT no es válido (dígito verificador incorrecto).',
      });
    }
  })
  .transform((valor) => normalizarCuit(valor) ?? valor);

// Tolerancia de llegada a un turno, en minutos. Rango acotado para que un
// error de tipeo no configure una espera absurda (5 horas de tope).
export const actualizarConfiguracionBodySchema = z.object({
  minutosTolerancia: z
    .number({ message: 'Ingresá los minutos de tolerancia.' })
    .int({ message: 'Los minutos deben ser un número entero.' })
    .min(0, { message: 'La tolerancia no puede ser negativa.' })
    .max(300, { message: 'La tolerancia no puede superar los 300 minutos.' }),
});

// Alta de hospital: nombre y CUIT obligatorios, el resto opcional. La
// tolerancia nace en 0 (sin espera) por default; despues se ajusta con
// `PATCH /hospitales/:id/configuracion`.
export const crearHospitalBodySchema = z.object({
  nombre: z
    .string({ message: 'Ingresá el nombre del hospital.' })
    .trim()
    .min(1, { message: 'Ingresá el nombre del hospital.' })
    .max(100, { message: 'Máximo 100 caracteres.' }),
  cuit: cuitSchema,
  telefono: z
    .string()
    .trim()
    .max(20, { message: 'Máximo 20 caracteres.' })
    .nullish(),
  email: z
    .string()
    .trim()
    .max(255, { message: 'Máximo 255 caracteres.' })
    .nullish(),
  direccion: z
    .string()
    .trim()
    .max(255, { message: 'Máximo 255 caracteres.' })
    .nullish(),
  ciudad: z
    .string()
    .trim()
    .max(100, { message: 'Máximo 100 caracteres.' })
    .nullish(),
  provincia: z
    .string()
    .trim()
    .max(100, { message: 'Máximo 100 caracteres.' })
    .nullish(),
  minutosTolerancia: z
    .number({ message: 'Ingresá los minutos de tolerancia.' })
    .int({ message: 'Los minutos deben ser un número entero.' })
    .min(0, { message: 'La tolerancia no puede ser negativa.' })
    .max(300, { message: 'La tolerancia no puede superar los 300 minutos.' })
    .default(0),
});

// La edicion es parcial y no toca la tolerancia (va por `/configuracion`).
export const actualizarHospitalBodySchema = crearHospitalBodySchema
  .omit({ minutosTolerancia: true })
  .partial();

export type ListarHospitalesQuery = z.infer<typeof listarHospitalesQuerySchema>;
export type HospitalIdParams = z.infer<typeof hospitalIdParamsSchema>;
export type CrearHospitalBody = z.infer<typeof crearHospitalBodySchema>;
export type ActualizarHospitalBody = z.infer<
  typeof actualizarHospitalBodySchema
>;
export type ActualizarConfiguracionBody = z.infer<
  typeof actualizarConfiguracionBodySchema
>;
