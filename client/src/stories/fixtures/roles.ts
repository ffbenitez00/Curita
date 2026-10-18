import type { Permiso, RolConPermisos } from '@/types/permiso';

/** Fixtures compartidos por las stories de `/dashboard/roles`. */

export const PERMISOS_MOCK: Permiso[] = [
  {
    id: 'pe-1',
    nombre: 'usuarios.ver',
    descripcion: 'Ver el listado y la ficha de los usuarios del hospital.',
  },
  {
    id: 'pe-2',
    nombre: 'usuarios.crear',
    descripcion: 'Dar de alta usuarios en el hospital.',
  },
  {
    id: 'pe-3',
    nombre: 'usuarios.editar',
    descripcion: 'Modificar los datos de los usuarios del hospital.',
  },
  {
    id: 'pe-4',
    nombre: 'usuarios.gestionar_roles',
    descripcion: 'Agregar y quitar roles a los usuarios del hospital.',
  },
  {
    id: 'pe-5',
    nombre: 'hospitales.ver',
    descripcion: 'Ver el listado de hospitales del sistema.',
  },
  {
    id: 'pe-6',
    nombre: 'roles.ver',
    descripcion: 'Ver los roles y el catálogo de permisos del sistema.',
  },
  {
    id: 'pe-7',
    nombre: 'roles.gestionar_permisos',
    descripcion: 'Cambiar qué permisos tiene cada rol.',
  },
  {
    id: 'pe-8',
    nombre: 'auditoria.ver',
    descripcion: 'Consultar la bitácora de auditoría.',
  },
];

export const ROLES_MOCK: RolConPermisos[] = [
  {
    id: 'rol-1',
    nombre: 'SUPER_ADMIN',
    descripcion: 'Administración global del sistema',
    permisos: PERMISOS_MOCK.map((permiso) => permiso.nombre),
  },
  {
    id: 'rol-2',
    nombre: 'HOSPITAL_ADMIN',
    descripcion: 'Administración de un hospital',
    permisos: ['usuarios.ver', 'usuarios.crear', 'roles.ver', 'auditoria.ver'],
  },
  {
    id: 'rol-3',
    nombre: 'MEDICO',
    descripcion: 'Atención médica, turnos y recetas',
    permisos: ['usuarios.ver', 'auditoria.ver'],
  },
  {
    id: 'rol-4',
    nombre: 'PACIENTE',
    descripcion: 'Gestión de sus datos, turnos y acceso a su información',
    permisos: [],
  },
];
