import type { HospitalBasico, HospitalRepository } from './hospital.repository.js';
import type { ListarHospitalesQuery } from './hospital.schemas.js';

export interface HospitalService {
  listarActivos(query: ListarHospitalesQuery): Promise<{ items: HospitalBasico[]; total: number }>;
}

export function createHospitalService({
  repository,
}: {
  repository: HospitalRepository;
}): HospitalService {
  return {
    async listarActivos(query) {
      const { pagina, porPagina } = query;
      const offset = (pagina - 1) * porPagina;

      // Para listar hospitales no necesitamos filtrar por rol del actor
      // porque solo SUPER_ADMIN global puede acceder a este endpoint
      const items = await repository.listarActivos();
      const total = items.length;

      // Aplicar paginación en memoria (la lista de hospitales es pequeña)
      const itemsPaginados = items.slice(offset, offset + porPagina);

      return { items: itemsPaginados, total };
    },
  };
}