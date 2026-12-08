/**
 * Fila completa de un hospital (activo o dado de baja), tal como la devuelve
 * `GET /hospitales`.
 */
export type Hospital = {
  id: string;
  nombre: string;
  /**
   * CUIT en forma canónica: 11 dígitos sin guiones (`30641237899`). Para
   * mostrar se aplica `formatearCuit` de `@/lib/cuit`.
   */
  cuit: string;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  ciudad: string | null;
  provincia: string | null;
  /**
   * URL pública del logo (`/logos/{token}/hospital-logo.png`) o `null` si el
   * hospital no tiene. La presencia real del archivo no se chequea en el
   * listado: `HospitalLogo` resuelve el fallback por vista.
   */
  logoUrl: string | null;
  /** 0 cuando no está configurado (default del negocio). */
  minutosTolerancia: number;
  /** Timestamp ISO de la baja lógica; `null` = hospital activo. */
  fechaBaja: string | null;
};

export type ListarHospitalesResponse = {
  items: Hospital[];
  total: number;
};

/** Valores del filtro de estado del listado. */
export type FiltroHospitalEstado = 'activos' | 'baja' | 'todos';

/** Query del listado: `GET /hospitales?pagina=&porPagina=&q=&estado=`. */
export type ListarHospitalesQuery = {
  q?: string;
  estado?: FiltroHospitalEstado;
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina?: number;
  porPagina?: number;
};

export type CrearHospitalRequest = {
  nombre: string;
  cuit: string;
  telefono?: string | null;
  email?: string | null;
  direccion?: string | null;
  ciudad?: string | null;
  provincia?: string | null;
};

/**
 * La edición es parcial: los campos ausentes no se tocan y `null` limpia el
 * campo. La tolerancia no vive acá: se ajusta por `/configuracion`.
 */
export type EditarHospitalRequest = Partial<CrearHospitalRequest>;

export type ConfiguracionHospital = {
  id: string;
  /** NULL = sin configurar (el negocio usa su default). */
  minutosTolerancia: number | null;
};
