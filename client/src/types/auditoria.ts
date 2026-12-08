/** Evento inmutable de la bitácora (`GET /auditoria`). */
export type EventoAuditoria = {
  id: string;
  fechaAlta: string;
  idUsuario: string | null;
  usuarioNombre: string | null;
  usuarioApellido: string | null;
  idHospital: string | null;
  hospitalNombre: string | null;
  rol: string | null;
  modulo: string;
  accion: string;
  entidad: string | null;
  idEntidad: string | null;
  descripcion: string;
  datos: Record<string, unknown> | null;
  ip: string | null;
  userAgent: string | null;
};

export type ListarAuditoriaQuery = {
  idHospital?: string;
  idUsuario?: string;
  modulo?: string;
  accion?: string;
  entidad?: string;
  idEntidad?: string;
  q?: string;
  fechaDesde?: string;
  fechaHasta?: string;
  orden?: string;
  direccion?: 'asc' | 'desc';
  pagina: number;
  porPagina: number;
};

export type ListarAuditoriaResponse = {
  filas: EventoAuditoria[];
  total: number;
};
