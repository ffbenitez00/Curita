/** Un permiso del catalogo global. */
export type Permiso = {
  id: string;
  nombre: string;
  descripcion: string | null;
};

/** Un rol del sistema con los nombres de los permisos que tiene asignados. */
export type RolConPermisos = {
  id: string;
  nombre: string;
  descripcion: string | null;
  permisos: string[];
};

export type ReemplazarPermisosRequest = {
  permisos: string[];
};

export type ListarRolesResponse = { items: RolConPermisos[] };
export type ListarPermisosResponse = { items: Permiso[] };

export type ModuloPermisos = {
  /** Prefijo antes del punto del nombre del permiso. */
  clave: string;
  etiqueta: string;
  permisos: Permiso[];
};

/** Etiqueta legible de un rol del sistema. */
export const ETIQUETAS_ROL: Record<string, string> = {
  SUPER_ADMIN: 'Super admin',
  HOSPITAL_ADMIN: 'Admin de hospital',
  MEDICO: 'Médico',
  ENFERMERO: 'Enfermero',
  FARMACEUTA: 'Farmacéutico',
  RECEPCIONISTA: 'Recepcionista',
  PACIENTE: 'Paciente',
  AUDITOR: 'Auditor',
};

export function etiquetaDeRol(nombre: string): string {
  return ETIQUETAS_ROL[nombre] ?? nombre;
}

const ETIQUETAS_MODULO: Record<string, string> = {
  usuarios: 'Usuarios',
  hospitales: 'Hospitales',
  roles: 'Roles y permisos',
  turnos: 'Turnos',
  atenciones: 'Atenciones',
  estudios: 'Estudios',
  recetas: 'Recetas',
  condiciones: 'Condiciones',
  historial: 'Historial',
  farmacos: 'Farmacia',
  lotes: 'Lotes',
  pacientes: 'Pacientes',
  profesionales: 'Profesionales',
  auditoria: 'Auditoría',
};

function etiquetaDeModulo(clave: string): string {
  return ETIQUETAS_MODULO[clave] ?? clave;
}

/** `usuarios.dar_de_baja` → `Dar de baja`. */
export function etiquetaDePermiso(nombre: string): string {
  const recurso = nombre.split('.')[1] ?? nombre;
  const palabras = recurso.replace(/_/g, ' ');
  return palabras.charAt(0).toUpperCase() + palabras.slice(1);
}

/**
 * El nombre del permiso es `MODULO.recurso`, asi que el modulo sale del
 * prefijo antes del punto. Agrupar en el cliente evita que el backend mande
 * dos veces la misma informacion ya separada.
 */
export function agruparPorModulo(permisos: Permiso[]): ModuloPermisos[] {
  const porClave = new Map<string, Permiso[]>();

  for (const permiso of permisos) {
    const clave = permiso.nombre.split('.')[0] ?? permiso.nombre;
    const grupo = porClave.get(clave);
    if (grupo) {
      grupo.push(permiso);
    } else {
      porClave.set(clave, [permiso]);
    }
  }

  return [...porClave.entries()]
    .map(([clave, items]) => ({
      clave,
      etiqueta: etiquetaDeModulo(clave),
      permisos: items,
    }))
    .sort((a, b) => a.clave.localeCompare(b.clave));
}
