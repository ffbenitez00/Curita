import { z } from 'zod';

export const profesionalIdParamsSchema = z.object({ idPersona: z.uuid() });

export const listarProfesionalesQuerySchema = z.object({
  idEspecialidad: z.uuid().optional(),
  soloActivos: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value !== 'false'),
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
});

export const registrarMedicoBodySchema = z.object({
  idPersona: z.uuid(),
  numeroMatricula: z
    .string({ message: 'Ingresá el número de matrícula.' })
    .trim()
    .min(1, { message: 'Ingresá el número de matrícula.' })
    .max(20, { message: 'Máximo 20 caracteres.' }),
  idEspecialidades: z.array(z.uuid()).default([]),
});

// Enfermeros y farmacéutas se registran con la misma forma: la diferencia esta
// en la tabla de subtipo donde cae la matricula.
export const registrarEnfermeroBodySchema = registrarMedicoBodySchema;
export const registrarFarmaceutaBodySchema = registrarMedicoBodySchema;

export const asignarEspecialidadBodySchema = z.object({
  idEspecialidad: z.uuid(),
});

export const crearEspecialidadBodySchema = z.object({
  nombre: z
    .string({ message: 'Ingresá el nombre de la especialidad.' })
    .trim()
    .min(1, { message: 'Ingresá el nombre de la especialidad.' })
    .max(100, { message: 'Máximo 100 caracteres.' }),
  descripcion: z.string().trim().max(255).optional(),
});

export type ListarProfesionalesQuery = z.infer<
  typeof listarProfesionalesQuerySchema
>;
export type RegistrarMedicoBody = z.infer<typeof registrarMedicoBodySchema>;
export type AsignarEspecialidadBody = z.infer<
  typeof asignarEspecialidadBodySchema
>;
export type CrearEspecialidadBody = z.infer<typeof crearEspecialidadBodySchema>;
