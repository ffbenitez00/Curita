/**
 * Contexto de autorizacion compartido por request.
 *
 * Lo escribe `createRequireActor` en `res.locals.actor` y lo consumen los
 * services para resolver alcance sin volver a consultar roles.
 */
export type ActorHospital = {
  /** Usuario autenticado. */
  usuarioId: string;
  /**
   * `persona.id` del actor, o null si el usuario todavia no esta asociado a una
   * persona. Permite acotar el alcance de un actor `PACIENTE` a su propia
   * ficha: un paciente no deberia poder leer la de otro.
   */
  idPersona: string | null;
  /**
   * Nombres de todos los roles del actor, sin distinguir si son globales o de
   * hospital. Se deja la distincion para el middleware, que ya la resolvio.
   */
  roles: string[];
  /**
   * Roles globales del actor (con id_hospital = null). Permite a los services
   * saber si el actor tiene un rol global sin tener que consultar de nuevo.
   */
  rolesGlobal: string[];
  /**
   * Hospital sobre el que el actor opera en este request. Es el del `path` si
   * se exigio `hospitalIdParam`; si no, el primero asignado.
   */
  idHospitalActivo: string | null;
};
