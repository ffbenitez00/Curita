/**
 * Fármaco vinculado a una condición (par fármaco × condición de
 * `contraindicado_en`). `id` es el fármaco: con el mismo id se quita el par.
 */
export type ContraindicadoEn = {
  id: string;
  nombreComercial: string;
};

/**
 * Par fármaco × fármaco de `contraindicado_con`, desde la vista del fármaco
 * base: `idFarmaco` es el otro integrante de la pareja.
 */
export type ContraindicadoCon = {
  idFarmaco: string;
  nombreComercial: string;
};

/** Contexto de la última escritura del catálogo global. */
export type UltimaModificacionCondicion = {
  idUsuario: string | null;
  usuarioNombre: string | null;
  usuarioApellido: string | null;
  idHospital: string | null;
  hospitalNombre: string | null;
  fecha: string;
};

/** Catálogo global de condiciones; sin hospital propio en la fila. */
export type Condicion = {
  id: string;
  nombre: string;
  tipo: string | null;
  descripcion: string | null;
  ultimaModificacion: UltimaModificacionCondicion;
  /** Fármacos en los que está contraindicada. */
  contraindicadoEn: ContraindicadoEn[];
};

export type CrearCondicionRequest = {
  nombre: string;
  tipo?: string | null;
  descripcion?: string | null;
};

export type EditarCondicionRequest = {
  nombre?: string;
  /** `null` limpia el campo; ausente lo deja como está. */
  tipo?: string | null;
  descripcion?: string | null;
};

export type AgregarContraindicadoEnRequest = {
  idFarmaco: string;
};

export type AgregarContraindicadoConRequest = {
  idRelacionado: string;
};
