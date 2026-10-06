/**
 * Catalogo de permisos y su asignacion inicial por rol.
 *
 * Convencion de nombres: `MODULO.recurso` en minusculas. El modulo es el
 * prefijo antes del punto, asi el cliente puede agrupar la matriz sin que el
 * backend mande nada agrupado.
 *
 * El catalogo se siembra y se lee, no se crea desde la UI: describe lo que el
 * codigo es capaz de hacer. Lo que se gestiona es que rol tiene cual.
 */

export type PermisoSeed = {
  nombre: string;
  descripcion: string;
};

export type AsignacionRolSeed = {
  rol: string;
  permisos: string[];
};

export const PERMISOS_SEED = [
  // Usuarios
  {
    nombre: 'usuarios.ver',
    descripcion: 'Ver el listado y la ficha de los usuarios del hospital.',
  },
  {
    nombre: 'usuarios.crear',
    descripcion: 'Dar de alta usuarios en el hospital.',
  },
  {
    nombre: 'usuarios.editar',
    descripcion: 'Modificar los datos de los usuarios del hospital.',
  },
  {
    nombre: 'usuarios.dar_de_baja',
    descripcion: 'Dar de baja y reactivar usuarios del hospital.',
  },
  {
    nombre: 'usuarios.gestionar_roles',
    descripcion: 'Agregar y quitar roles a los usuarios del hospital.',
  },

  // Hospitales
  {
    nombre: 'hospitales.ver',
    descripcion: 'Ver el listado de hospitales del sistema.',
  },
  {
    nombre: 'hospitales.crear',
    descripcion: 'Registrar un hospital en el sistema.',
  },
  {
    nombre: 'hospitales.editar',
    descripcion: 'Modificar los datos de un hospital.',
  },

  // Roles y permisos
  {
    nombre: 'roles.ver',
    descripcion: 'Ver los roles y el catalogo de permisos del sistema.',
  },
  {
    nombre: 'roles.gestionar_permisos',
    descripcion: 'Cambiar que permisos tiene cada rol.',
  },

  // Turnos
  {
    nombre: 'turnos.ver',
    descripcion: 'Ver la agenda de turnos.',
  },
  {
    nombre: 'turnos.gestionar',
    descripcion: 'Pedir, reprogramar y dar de baja turnos.',
  },
  {
    nombre: 'turnos.cancelar',
    descripcion: 'Cancelar turnos notificando a los involucrados.',
  },

  // Estudios
  {
    nombre: 'estudios.ver',
    descripcion: 'Ver los estudios de los pacientes.',
  },
  {
    nombre: 'estudios.gestionar',
    descripcion: 'Cargar estudios y cambiar su estado.',
  },

  // Farmacia
  {
    nombre: 'farmacos.ver',
    descripcion: 'Ver el catalogo de farmacos.',
  },
  {
    nombre: 'farmacos.gestionar',
    descripcion: 'Alta y baja de farmacos en el catalogo.',
  },

  // Lotes
  {
    nombre: 'lotes.ver',
    descripcion: 'Ver los lotes y su stock.',
  },
  {
    nombre: 'lotes.recibir',
    descripcion: 'Registrar el ingreso de lotes al deposito.',
  },
  {
    nombre: 'lotes.despachar',
    descripcion: 'Registrar el despacho de lotes.',
  },
  {
    nombre: 'lotes.dar_de_baja',
    descripcion: 'Dar de baja lotes por vencimiento o rechazo.',
  },

  // Pacientes
  {
    nombre: 'pacientes.ver',
    descripcion: 'Ver las fichas de los pacientes.',
  },
  {
    nombre: 'pacientes.gestionar',
    descripcion: 'Registrar y modificar pacientes.',
  },

  // Profesionales
  {
    nombre: 'profesionales.ver',
    descripcion: 'Ver los profesionales del hospital.',
  },
  {
    nombre: 'profesionales.gestionar',
    descripcion: 'Alta y baja de profesionales.',
  },

  // Auditoria
  {
    nombre: 'auditoria.ver',
    descripcion: 'Consultar la bitacora de auditoria.',
  },
] satisfies PermisoSeed[];

/** Permisos que se le dan a cada rol. */
export const ASIGNACIONES_ROL_SEED = {
  SUPER_ADMIN: PERMISOS_SEED.map((item) => item.nombre),

  HOSPITAL_ADMIN: PERMISOS_SEED.map((item) => item.nombre).filter(
    (nombre) =>
      !nombre.startsWith('hospitales.') &&
      nombre !== 'roles.gestionar_permisos',
  ),

  MEDICO: [
    'pacientes.ver',
    'turnos.ver',
    'turnos.gestionar',
    'estudios.ver',
    'estudios.gestionar',
    'profesionales.ver',
    'lotes.ver',
  ],

  ENFERMERO: [
    'pacientes.ver',
    'turnos.ver',
    'turnos.gestionar',
    'estudios.ver',
    'profesionales.ver',
    'lotes.ver',
  ],

  FARMACEUTA: [
    'pacientes.ver',
    'farmacos.ver',
    'farmacos.gestionar',
    'lotes.ver',
  ],

  RECEPCIONISTA: [
    'pacientes.ver',
    'pacientes.gestionar',
    'turnos.ver',
    'turnos.gestionar',
  ],

  AUDITOR: [
    'usuarios.ver',
    'roles.ver',
    'hospitales.ver',
    'turnos.ver',
    'estudios.ver',
    'profesionales.ver',
    'farmacos.ver',
    'lotes.ver',
    'pacientes.ver',
    'auditoria.ver',
  ],

  PACIENTE: ['pacientes.ver'],
} satisfies Record<string, string[]>;
