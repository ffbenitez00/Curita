import { z } from 'zod';

export const rolIdParamsSchema = z.object({
  id: z.uuid({ message: 'El id del rol es requerido.' }),
});

export type RolIdParams = z.infer<typeof rolIdParamsSchema>;

/**
 * El body manda el conjunto completo de permisos del rol: el service hace la
 * diferencia. Un array vacio deja el rol sin ninguno.
 */
export const reemplazarPermisosBodySchema = z.object({
  permisos: z.array(z.uuid({ message: 'Cada permiso debe ser un id válido.' })),
});

export type ReemplazarPermisosBody = z.infer<
  typeof reemplazarPermisosBodySchema
>;
