/**
 * Catalogo de permisos y su asignacion inicial por rol.
 *
 * Convencion de nombres: `MODULO.recurso` en minusculas. El modulo es el
 * prefijo antes del punto, asi el cliente puede agrupar la matriz sin que el
 * backend mande nada agrupado.
 *
 * Sufijo de alcance: `X.ver` es el ambito restringido (los turnos propios, los
 * que le corresponden al actor) y `X.ver_todos` es el ambito amplio (todos los
 * del hospital). La ruta siempre exige `X.ver`; el service mira `X.ver_todos`
 * para decidir si filtra por actor. Los roles que ven todo reciben ambos.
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
  {
    nombre: 'hospitales.baja',
    descripcion: 'Dar de baja y reactivar un hospital del sistema.',
  },
  {
    nombre: 'hospitales.configurar',
    descripcion:
      'Configurar los parametros del hospital, como los minutos de tolerancia.',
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
    descripcion: 'Ver la agenda de turnos en ambito propio.',
  },
  {
    nombre: 'turnos.ver_todos',
    descripcion: 'Ver todos los turnos del hospital.',
  },
  {
    nombre: 'turnos.solicitar',
    descripcion: 'Solicitar un turno desde el calendario de reserva.',
  },
  {
    nombre: 'turnos.programar',
    descripcion:
      'Cargar y programar turnos por medico, especialidad, franja y consultorio.',
  },
  {
    nombre: 'turnos.gestionar',
    descripcion: 'Reprogramar y dar de baja turnos ya habilitados.',
  },
  {
    nombre: 'turnos.cancelar',
    descripcion: 'Cancelar turnos notificando a los involucrados.',
  },
  {
    nombre: 'turnos.recepcionar',
    descripcion:
      'Buscar paciente por DNI e iniciar la visita respetando la tolerancia.',
  },
  {
    nombre: 'turnos.asignar',
    descripcion:
      'Asignar manualmente un turno libre a un paciente ya registrado (o dado de alta en el momento).',
  },
  {
    nombre: 'turnos.atender',
    descripcion:
      'Ejecutar la atencion: cambiar el estado, cargar el reporte y finalizar.',
  },

  // Atenciones (historico de visitas)
  {
    nombre: 'atenciones.ver',
    descripcion: 'Ver el historico de visitas y sus estados.',
  },

  // Estudios
  {
    nombre: 'estudios.subir',
    descripcion: 'Subir estudios (PDF o documentos) de los pacientes.',
  },
  {
    nombre: 'estudios.ver',
    descripcion: 'Ver los estudios de los pacientes.',
  },
  {
    nombre: 'estudios.verificar',
    descripcion:
      'Verificar estudios: marcarlos vigentes o rechazados y dar de alta la condicion.',
  },

  // Recetas
  {
    nombre: 'recetas.ver',
    descripcion:
      'Ver recetas: el paciente las propias y el médico las que emitió.',
  },
  {
    nombre: 'recetas.ver_todos',
    descripcion: 'Ver todas las recetas, del hospital o de cualquier origen.',
  },
  {
    nombre: 'recetas.emitir',
    descripcion:
      'Emitir recetas: buscar paciente por DNI y seleccionar los farmacos.',
  },
  {
    nombre: 'recetas.dispensar',
    descripcion:
      'Dispensar recetas segun el stock disponible y los estados de la receta.',
  },

  // Condiciones y contraindicaciones
  {
    nombre: 'condiciones.ver',
    descripcion: 'Ver las condiciones y las contraindicaciones registradas.',
  },
  {
    nombre: 'condiciones.gestionar',
    descripcion:
      'Cargar condiciones y reglas de contraindicacion (condicion x farmaco y farmaco x farmaco).',
  },

  // Historial medico
  {
    nombre: 'historial.ver',
    descripcion:
      'Ver el historial clínico general de un paciente (datos personales, turnos y visitas, condiciones y estudios, recetas y retiros).',
  },
  {
    nombre: 'historial.propio',
    descripcion: 'Ver el propio historial clínico general.',
  },

  // Pacientes
  {
    nombre: 'pacientes.ver',
    descripcion: 'Ver las fichas de los pacientes.',
  },
  {
    nombre: 'pacientes.crear',
    descripcion:
      'Dar de alta una persona sin usuario desde el flujo de recepción de turnos.',
  },
  {
    nombre: 'pacientes.gestionar',
    descripcion: 'Registrar y modificar pacientes.',
  },
  {
    nombre: 'pacientes.propio',
    descripcion: 'Ver la propia ficha de paciente desde el portal.',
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

  // Farmacos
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
    nombre: 'lotes.dar_de_baja',
    descripcion: 'Dar de baja lotes por vencimiento o rechazo.',
  },

  // Auditoria
  {
    nombre: 'auditoria.ver',
    descripcion: 'Consultar la bitacora de auditoria.',
  },
] satisfies PermisoSeed[];

/** Permisos que se le dan a cada rol. Matriz explicita, revisable en el diff. */
export const ASIGNACIONES_ROL_SEED = {
  SUPER_ADMIN: PERMISOS_SEED.map((item) => item.nombre),

  HOSPITAL_ADMIN: [
    'usuarios.ver',
    'usuarios.crear',
    'usuarios.editar',
    'usuarios.gestionar_roles',
    'hospitales.ver',
    'hospitales.configurar',
    'roles.ver',
    'turnos.ver',
    'turnos.ver_todos',
    'turnos.programar',
    'turnos.gestionar',
    'turnos.recepcionar',
    'turnos.asignar',
    'turnos.cancelar',
    'atenciones.ver',
    'estudios.ver',
    'estudios.verificar',
    'historial.ver',
    'condiciones.ver',
    'condiciones.gestionar',
    'pacientes.ver',
    'pacientes.gestionar',
    'profesionales.ver',
    'profesionales.gestionar',
    'farmacos.ver',
    'farmacos.gestionar',
    'lotes.ver',
    'lotes.recibir',
    'lotes.dar_de_baja',
    'auditoria.ver',
  ],

  MEDICO: [
    'turnos.ver',
    'turnos.atender',
    'turnos.cancelar',
    'pacientes.ver',
    'historial.ver',
    'estudios.ver',
    'estudios.verificar',
    'condiciones.ver',
    'recetas.emitir',
    // El médico ve en la vista independiente solo las recetas que emitió.
    'recetas.ver',
    'farmacos.ver',
    'profesionales.ver',
    'lotes.ver',
  ],

  ENFERMERO: [
    'turnos.ver',
    'pacientes.ver',
    'historial.ver',
    'estudios.ver',
    'profesionales.ver',
    'lotes.ver',
  ],

  FARMACEUTA: [
    'pacientes.ver',
    'farmacos.ver',
    'farmacos.gestionar',
    'lotes.ver',
    'lotes.recibir',
    'lotes.dar_de_baja',
    // Convencion del catalogo: el rol de ambito amplio recibe `ver` y
    // `ver_todos`, porque la ruta siempre exige `ver` y el service mira
    // `ver_todos`.
    'recetas.ver',
    'recetas.ver_todos',
    'recetas.dispensar',
  ],

  RECEPCIONISTA: [
    'turnos.ver',
    'turnos.ver_todos',
    // Recepción también carga tandas y publica los turnos inactivos: es el
    // flujo operativo del mostrador, sin depender del administrador.
    'turnos.programar',
    'turnos.gestionar',
    'turnos.recepcionar',
    'turnos.asignar',
    'atenciones.ver',
    'pacientes.ver',
    'pacientes.crear',
    'pacientes.gestionar',
  ],

  AUDITOR: [
    'auditoria.ver',
    'usuarios.ver',
    'roles.ver',
    'hospitales.ver',
    'turnos.ver',
    'turnos.ver_todos',
    'atenciones.ver',
    'estudios.ver',
    // Ver tambien `recetas.ver` por la misma convencion de ambito amplio.
    'recetas.ver',
    'recetas.ver_todos',
    'pacientes.ver',
    'profesionales.ver',
    'farmacos.ver',
    'lotes.ver',
  ],

  PACIENTE: [
    'pacientes.propio',
    'turnos.ver',
    'turnos.solicitar',
    'turnos.cancelar',
    'recetas.ver',
    'estudios.ver',
    'estudios.subir',
    'historial.propio',
  ],
} satisfies Record<string, string[]>;
