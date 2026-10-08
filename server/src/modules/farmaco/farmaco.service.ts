import { AppError } from '../../lib/http-error.js';
import {
  isCheckViolation,
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import type {
  CondicionListada,
  CrearFarmacoInput,
  ExcipienteListado,
  FarmacoDetalle,
  FarmacoListado,
  FarmacoRepository,
  PrincipioActivoListado,
} from './farmaco.repository.js';
import type {
  BuscarFarmacoQuery,
  CrearFarmacoBody,
} from './farmaco.schemas.js';

// Nombres de constraints generados por drizzle en la migracion 0005.
const FK_PRINCIPIO_ACTIVO =
  'farmaco_pa_id_principio_activo_principio_activo_id_fk';
const FK_EXCIPIENTE = 'farmaco_ex_id_excipiente_excipiente_id_fk';
const FK_CONDICION = 'contraindicado_en_id_condicion_condicion_id_fk';
const FK_FARMACO_RELACIONADO =
  'contraindicado_con_id_farmaco_relacionado_farmaco_id_fk';
const CHECK_CONTRAINDICADO_CON = 'contraindicado_con_distintos_check';
const IDX_FARMACO_PA = 'farmaco_pa_asignacion_activa_idx';
const IDX_FARMACO_EX = 'farmaco_ex_asignacion_activa_idx';
const IDX_CONTRAINDICADO_EN = 'contraindicado_en_asignacion_activa_idx';
const IDX_CONTRAINDICADO_CON = 'contraindicado_con_asignacion_activa_idx';

export type ListarFarmacosResultado = {
  filas: FarmacoListado[];
  total: number;
};

export interface FarmacoService {
  obtener(idFarmaco: string): Promise<FarmacoDetalle>;
  buscar(input: BuscarFarmacoQuery): Promise<ListarFarmacosResultado>;
  listarCondiciones(): Promise<CondicionListada[]>;
  listarPrincipiosActivos(): Promise<PrincipioActivoListado[]>;
  listarExcipientes(): Promise<ExcipienteListado[]>;
  crear(input: CrearFarmacoBody): Promise<{ id: string }>;
}

export function createFarmacoService({
  repository,
}: {
  repository: FarmacoRepository;
}): FarmacoService {
  return {
    async obtener(idFarmaco) {
      const farmaco = await repository.buscarPorId(idFarmaco);

      if (!farmaco) {
        throw new AppError(
          404,
          'FARMACO_NO_ENCONTRADO',
          'El fármaco no existe.',
        );
      }

      return farmaco;
    },

    async buscar(input) {
      return repository.buscarPorTexto(input.search, input.limite);
    },

    async listarCondiciones() {
      return repository.listarCondiciones();
    },

    async listarPrincipiosActivos() {
      return repository.listarPrincipiosActivos();
    },

    async listarExcipientes() {
      return repository.listarExcipientes();
    },

    async crear(input) {
      const datos: CrearFarmacoInput = {
        nombreComercial: input.nombreComercial,
        descripcion: input.descripcion ?? null,
        presentacion: input.presentacion ?? null,
        cantidad: input.cantidad ?? null,
        unidad: input.unidad ?? null,
        laboratorio: input.laboratorio ?? null,
        principiosActivos: input.principiosActivos.map((componente) => ({
          idPrincipioActivo: componente.idPrincipioActivo,
          cantidad: componente.cantidad ?? null,
          unidad: componente.unidad ?? null,
        })),
        excipientes: input.excipientes.map((componente) => ({
          idExcipiente: componente.idExcipiente,
          cantidad: componente.cantidad ?? null,
          unidad: componente.unidad ?? null,
          funcion: componente.funcion ?? null,
        })),
        contraindicadoEn: input.contraindicadoEn,
        contraindicadoCon: input.contraindicadoCon,
      };

      try {
        return await repository.crear(datos);
      } catch (error) {
        if (isForeignKeyViolation(error, FK_PRINCIPIO_ACTIVO)) {
          throw new AppError(
            400,
            'PRINCIPIO_ACTIVO_INVALIDO',
            'Algún principio activo indicado no existe.',
          );
        }
        if (isForeignKeyViolation(error, FK_EXCIPIENTE)) {
          throw new AppError(
            400,
            'EXCIPIENTE_INVALIDO',
            'Algún excipiente indicado no existe.',
          );
        }
        if (isForeignKeyViolation(error, FK_CONDICION)) {
          throw new AppError(
            400,
            'CONDICION_INVALIDA',
            'Alguna de las condiciones indicadas no existe.',
          );
        }
        if (isForeignKeyViolation(error, FK_FARMACO_RELACIONADO)) {
          throw new AppError(
            400,
            'FARMACO_RELACIONADO_INVALIDO',
            'Algún fármaco contraindicado no existe.',
          );
        }
        // Hoy es inalcanzable: `id_farmaco` lo genera la base, asi que nunca
        // puede coincidir con el `id_farmaco_relacionado` que manda el cliente.
        // Se traduce igual para que el dia que `farmaco` acepte un id del
        // cliente no aparezca un 500.
        if (isCheckViolation(error, CHECK_CONTRAINDICADO_CON)) {
          throw new AppError(
            400,
            'AUTOCONTRAINDICACION',
            'Un fármaco no puede ser contraindicado consigo mismo.',
          );
        }
        // Repetir el mismo principio activo, excipiente, condicion o farmaco
        // dentro del mismo request choca con el indice parcial de asignaciones
        // activas.
        if (
          isUniqueViolation(error, IDX_FARMACO_PA) ||
          isUniqueViolation(error, IDX_FARMACO_EX) ||
          isUniqueViolation(error, IDX_CONTRAINDICADO_EN) ||
          isUniqueViolation(error, IDX_CONTRAINDICADO_CON)
        ) {
          throw new AppError(
            400,
            'ASIGNACION_DUPLICADA',
            'Hay un elemento repetido en la composición o las contraindicaciones.',
          );
        }
        throw error;
      }
    },
  };
}
