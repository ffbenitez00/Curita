/**
 * Catalogo de rutas del dashboard, fuente de verdad en el servidor.
 *
 * El cliente consume este catalogo en lugar de duplicar la lista de enlaces.
 * Cada entrada declara el permiso de dominio que la habilita: es el mismo que
 * exige el endpoint y el que evalua `RequirePermiso` en el cliente. `null`
 * significa acceso general dentro del area autenticada.
 *
 * `roles` replica las guardas de rol que `AppRoutes` apila sobre algunas rutas
 * (por ejemplo, los tres listados de recetas). El rol viene de la vista activa
 * resuelta en el servidor, nunca del cliente. `'*'` equivale a cualquier rol.
 *
 * Solo entran rutas estaticas: una ruta con parametros no puede ofrecerse como
 * enlace generico desde una respuesta de IA.
 */

export type RutaIA = {
  /** Path absoluto del cliente, identico al de `AppRoutes`. */
  id: string;
  titulo: string;
  descripcion: string;
  permiso: string | null;
  roles: string[] | null;
};

export const CATALOGO_RUTAS: readonly RutaIA[] = [
  {
    id: '/dashboard',
    titulo: 'Dashboard',
    descripcion: 'Resumen general del sistema.',
    permiso: null,
    roles: null,
  },
  {
    id: '/dashboard/configuracion',
    titulo: 'Configuración',
    descripcion: 'Datos de contacto y cambio de contraseña de la cuenta.',
    permiso: null,
    roles: null,
  },
  {
    id: '/dashboard/hospitales',
    titulo: 'Hospitales',
    descripcion: 'Gestión global de los hospitales del sistema.',
    permiso: 'hospitales.ver',
    roles: ['SUPER_ADMIN'],
  },
  {
    id: '/dashboard/usuarios',
    titulo: 'Usuarios',
    descripcion: 'Cuentas de acceso, roles y autorizaciones por hospital.',
    permiso: 'usuarios.ver',
    roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'AUDITOR'],
  },
  {
    id: '/dashboard/profesionales',
    titulo: 'Profesionales',
    descripcion: 'Directorio asistencial y especialidades del hospital.',
    permiso: 'profesionales.ver',
    roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN'],
  },
  {
    id: '/dashboard/roles',
    titulo: 'Roles y permisos',
    descripcion: 'Roles del sistema y matriz de permisos.',
    permiso: 'roles.ver',
    roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN'],
  },
  {
    id: '/dashboard/auditoria',
    titulo: 'Auditoría',
    descripcion: 'Bitácora de las operaciones del sistema.',
    permiso: 'auditoria.ver',
    roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'AUDITOR'],
  },
  {
    id: '/dashboard/pacientes',
    titulo: 'Pacientes',
    descripcion: 'Consulta global de pacientes de todos los hospitales.',
    permiso: 'pacientes.ver',
    roles: [
      'SUPER_ADMIN',
      'HOSPITAL_ADMIN',
      'MEDICO',
      'ENFERMERO',
      'RECEPCIONISTA',
      'FARMACEUTA',
      'AUDITOR',
    ],
  },
  {
    id: '/dashboard/sala-espera',
    titulo: 'Sala de espera',
    descripcion: 'Pacientes del día para iniciar o continuar la atención.',
    permiso: 'turnos.atender',
    roles: ['SUPER_ADMIN', 'MEDICO'],
  },
  {
    id: '/dashboard/mi-agenda',
    titulo: 'Mi agenda',
    descripcion:
      'Agenda personal del médico con sus turnos y horarios disponibles.',
    permiso: 'turnos.ver',
    roles: ['MEDICO'],
  },
  {
    id: '/dashboard/recetas/emitir',
    titulo: 'Emitir receta',
    descripcion: 'Buscar paciente por DNI y registrar una prescripción.',
    permiso: 'recetas.emitir',
    roles: ['SUPER_ADMIN', 'MEDICO'],
  },
  {
    id: '/dashboard/recetas/emitidas',
    titulo: 'Mis emisiones',
    descripcion: 'Recetas emitidas por el prescriptor de la vista activa.',
    permiso: 'recetas.ver',
    roles: ['SUPER_ADMIN', 'MEDICO'],
  },
  {
    id: '/dashboard/estudios',
    titulo: 'Estudios',
    descripcion: 'Revisar y verificar estudios de los pacientes.',
    permiso: 'estudios.verificar',
    roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'MEDICO'],
  },
  {
    id: '/dashboard/condiciones',
    titulo: 'Condiciones y contraindicaciones',
    descripcion: 'Catálogo de condiciones y fármacos contraindicados.',
    permiso: 'condiciones.ver',
    roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'MEDICO'],
  },
  {
    id: '/dashboard/turnos',
    titulo: 'Turnos',
    descripcion: 'Agenda del hospital: programar tandas y dar de baja turnos.',
    permiso: 'turnos.ver',
    roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'RECEPCIONISTA'],
  },
  {
    id: '/dashboard/recepcion',
    titulo: 'Recepción',
    descripcion: 'Recepcionar pacientes y asignar turnos libres.',
    permiso: 'turnos.recepcionar',
    roles: ['SUPER_ADMIN', 'HOSPITAL_ADMIN', 'RECEPCIONISTA'],
  },
  {
    id: '/dashboard/farmacia',
    titulo: 'Farmacia',
    descripcion: 'Catálogo de fármacos y stock de lotes por hospital.',
    permiso: 'farmacos.ver',
    roles: [
      'SUPER_ADMIN',
      'HOSPITAL_ADMIN',
      'FARMACEUTA',
      'RECEPCIONISTA',
    ],
  },
  {
    id: '/dashboard/recetas',
    titulo: 'Recetas',
    descripcion: 'Prescripciones emitidas por hospital y su dispensación.',
    permiso: 'recetas.ver',
    roles: ['SUPER_ADMIN', 'FARMACEUTA', 'AUDITOR'],
  },
  {
    id: '/dashboard/solicitar-turno',
    titulo: 'Solicitar turno',
    descripcion: 'Calendario de turnos disponibles del portal del paciente.',
    permiso: 'turnos.solicitar',
    roles: ['PACIENTE'],
  },
  {
    id: '/dashboard/mis-turnos',
    titulo: 'Mis turnos',
    descripcion: 'Reservas propias y cancelación de las no atendidas.',
    permiso: 'turnos.solicitar',
    roles: ['PACIENTE'],
  },
  {
    id: '/dashboard/mis-estudios',
    titulo: 'Mis estudios',
    descripcion: 'Carga de estudios propios con archivos y condiciones.',
    permiso: 'estudios.subir',
    roles: ['PACIENTE'],
  },
  {
    id: '/dashboard/mis-recetas',
    titulo: 'Mis recetas',
    descripcion: 'Recetas propias emitidas en cualquier hospital.',
    permiso: 'recetas.ver',
    roles: ['PACIENTE'],
  },
  {
    id: '/dashboard/mi-historial',
    titulo: 'Mi historial',
    descripcion: 'Historial clínico propio de todos los hospitales.',
    permiso: 'historial.propio',
    roles: ['PACIENTE'],
  },
];

function habilitada(ruta: RutaIA, permisos: string[], rol: string | null) {
  const porPermiso = ruta.permiso === null || permisos.includes(ruta.permiso);
  const porRol =
    ruta.roles === null || (rol !== null && ruta.roles.includes(rol));
  return porPermiso && porRol;
}

/** Subset del catalogo que el actor puede usar con permisos y rol efectivos. */
export function rutasPermitidas(
  permisos: string[],
  rol: string | null,
): RutaIA[] {
  return CATALOGO_RUTAS.filter((ruta) => habilitada(ruta, permisos, rol));
}

/**
 * Filtra los enlaces devueltos por el modelo contra el catalogo permitido.
 * El modelo nunca elige enlaces por su cuenta: solo puede referirse a ids que
 * el servidor ya determino que el actor puede abrir.
 */
export function validarRutasElegidas(
  ids: string[],
  permisos: string[],
  rol: string | null,
): RutaIA[] {
  const permitidas = new Map(
    rutasPermitidas(permisos, rol).map((ruta) => [ruta.id, ruta]),
  );
  const vistas = new Set<string>();
  const resultado: RutaIA[] = [];

  for (const id of ids) {
    if (vistas.has(id)) continue;
    const ruta = permitidas.get(id);
    if (!ruta) continue;
    vistas.add(id);
    resultado.push(ruta);
    if (resultado.length === 3) break;
  }
  return resultado;
}
