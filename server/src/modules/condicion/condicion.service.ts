import { AppError } from '../../lib/http-error.js';
import {
  isCheckViolation,
  isForeignKeyViolation,
  isUniqueViolation,
} from '../../lib/pg-error.js';
import type {
  CondicionListada,
  CondicionRepository,
  ContextoCondicion,
  CrearCondicionInput,
  EditarCondicionInput,
} from './condicion.repository.js';
import type {
  ContraindicadoConBody,
  ContraindicadoEnBody,
  CrearCondicionBody,
  EditarCondicionBody,
} from './condicion.schemas.js';

// Nombres de constraints generados por drizzle en la migracion 0005.
const IDX_CONDICION_NOMBRE_ACTIVO = 'condicion_nombre_activo_idx';
const IDX_CONTRAINDICADO_EN = 'contraindicado_en_asignacion_activa_idx';
const IDX_CONTRAINDICADO_CON = 'contraindicado_con_asignacion_activa_idx';
const FK_CONTRAINDICADO_EN_FARMACO =
  'contraindicado_en_id_farmaco_farmaco_id_fk';
const FK_CONTRAINDICADO_EN_CONDICION =
  'contraindicado_en_id_condicion_condicion_id_fk';
const FK_CONTRAINDICADO_CON_FARMACO =
  'contraindicado_con_id_farmaco_farmaco_id_fk';
const FK_CONTRAINDICADO_CON_RELACIONADO =
  'contraindicado_con_id_farmaco_relacionado_farmaco_id_fk';
const CHECK_CONTRAINDICADO_CON = 'contraindicado_con_distintos_check';

const MENSAJE_CONDICION = 'La condición no existe.';
const MENSAJE_FARMACO = 'El fármaco no existe.';
const MENSAJE_CONTRAINDICACION = 'La contraindicación no existe.';

export interface CondicionService {
  listar(): Promise<CondicionListada[]>;
  crear(
    input: CrearCondicionBody,
    contexto: ContextoCondicion,
  ): Promise<{ id: string }>;
  editar(
    id: string,
    input: EditarCondicionBody,
    contexto: ContextoCondicion,
  ): Promise<void>;
  darDeBaja(id: string, contexto: ContextoCondicion): Promise<void>;
  agregarContraindicadoEn(
    idCondicion: string,
    input: ContraindicadoEnBody,
    contexto: ContextoCondicion,
  ): Promise<{ id: string }>;
  /**
   * Quita el fármaco de la condicion. `idContraindicado` es el fármaco
   * vinculado (la fila activa es unica por par); 404 si el par no esta activo.
   */
  quitarContraindicadoEn(
    idCondicion: string,
    idContraindicado: string,
    contexto: ContextoCondicion,
  ): Promise<void>;
  agregarContraindicadoCon(
    idFarmaco: string,
    input: ContraindicadoConBody,
  ): Promise<{ id: string }>;
  quitarContraindicadoCon(
    idFarmaco: string,
    idRelacionado: string,
  ): Promise<void>;
}

export function createCondicionService({
  repository,
}: {
  repository: CondicionRepository;
}): CondicionService {
  return {
    listar() {
      return repository.listar();
    },

    async crear(input, contexto) {
      const datos: CrearCondicionInput = {
        nombre: input.nombre,
        tipo: input.tipo ?? null,
        descripcion: input.descripcion ?? null,
      };

      try {
        return await repository.crear(datos, contexto);
      } catch (error) {
        // Una baja logica libera el nombre: solo choca entre activas.
        if (isUniqueViolation(error, IDX_CONDICION_NOMBRE_ACTIVO)) {
          throw new AppError(
            409,
            'CONDICION_DUPLICADA',
            'Ya existe una condición con ese nombre.',
          );
        }
        throw error;
      }
    },

    async editar(id, input, contexto) {
      const campos: EditarCondicionInput = {};
      if (input.nombre !== undefined) campos.nombre = input.nombre;
      if (input.tipo !== undefined) campos.tipo = input.tipo;
      if (input.descripcion !== undefined)
        campos.descripcion = input.descripcion;

      let actualizado: boolean;
      try {
        actualizado = await repository.editar(id, campos, contexto);
      } catch (error) {
        if (isUniqueViolation(error, IDX_CONDICION_NOMBRE_ACTIVO)) {
          throw new AppError(
            409,
            'CONDICION_DUPLICADA',
            'Ya existe una condición con ese nombre.',
          );
        }
        throw error;
      }

      if (!actualizado) {
        throw new AppError(404, 'CONDICION_NO_ENCONTRADA', MENSAJE_CONDICION);
      }
    },

    async darDeBaja(id, contexto) {
      const dadaDeBaja = await repository.darDeBaja(id, contexto);
      if (!dadaDeBaja) {
        throw new AppError(404, 'CONDICION_NO_ENCONTRADA', MENSAJE_CONDICION);
      }
    },

    async agregarContraindicadoEn(idCondicion, input, contexto) {
      await exigirCondicionActiva(repository, idCondicion);

      if (!(await repository.existeFarmaco(input.idFarmaco))) {
        throw new AppError(404, 'FARMACO_NO_ENCONTRADO', MENSAJE_FARMACO);
      }

      try {
        return await repository.agregarContraindicadoEn(
          {
            idCondicion,
            idFarmaco: input.idFarmaco,
          },
          contexto,
        );
      } catch (error) {
        // Las referencias se validan antes; la FK solo cubre la carrera entre
        // la validacion y el insert (un farmaco borrado en el medio).
        if (isForeignKeyViolation(error, FK_CONTRAINDICADO_EN_FARMACO)) {
          throw new AppError(404, 'FARMACO_NO_ENCONTRADO', MENSAJE_FARMACO);
        }
        if (isForeignKeyViolation(error, FK_CONTRAINDICADO_EN_CONDICION)) {
          throw new AppError(404, 'CONDICION_NO_ENCONTRADA', MENSAJE_CONDICION);
        }
        if (isUniqueViolation(error, IDX_CONTRAINDICADO_EN)) {
          throw new AppError(
            409,
            'ASIGNACION_DUPLICADA',
            'Ese fármaco ya está marcado como contraindicado en esta condición.',
          );
        }
        throw error;
      }
    },

    async quitarContraindicadoEn(idCondicion, idContraindicado, contexto) {
      const quitado = await repository.quitarContraindicadoEn(
        idCondicion,
        idContraindicado,
        contexto,
      );
      if (!quitado) {
        throw new AppError(
          404,
          'CONTRAINDICACION_NO_ENCONTRADA',
          MENSAJE_CONTRAINDICACION,
        );
      }
    },

    async agregarContraindicadoCon(idFarmaco, input) {
      const idRelacionado = input.idRelacionado;

      if (!(await repository.existeFarmaco(idFarmaco))) {
        throw new AppError(404, 'FARMACO_NO_ENCONTRADO', MENSAJE_FARMACO);
      }
      if (!(await repository.existeFarmaco(idRelacionado))) {
        throw new AppError(404, 'FARMACO_NO_ENCONTRADO', MENSAJE_FARMACO);
      }
      // La contraindicacion es simetrica. Se guarda siempre en el mismo orden
      // y se consulta la pareja en ambos sentidos para que A->B y B->A no
      // queden como dos filas distintas.
      const [primero, segundo] =
        idFarmaco <= idRelacionado
          ? [idFarmaco, idRelacionado]
          : [idRelacionado, idFarmaco];

      if (await repository.existeContraindicadoCon(primero, segundo)) {
        throw new AppError(
          409,
          'ASIGNACION_DUPLICADA',
          'Ese fármaco ya figura como contraindicado.',
        );
      }

      try {
        return await repository.agregarContraindicadoCon({
          idFarmaco: primero,
          idFarmacoRelacionado: segundo,
        });
      } catch (error) {
        if (
          isForeignKeyViolation(error, FK_CONTRAINDICADO_CON_FARMACO) ||
          isForeignKeyViolation(error, FK_CONTRAINDICADO_CON_RELACIONADO)
        ) {
          throw new AppError(404, 'FARMACO_NO_ENCONTRADO', MENSAJE_FARMACO);
        }
        // El check del schema prohíbe la pareja consigo mismo: se traduce a 422
        // (request semanticamente invalido, no un conflicto).
        if (isCheckViolation(error, CHECK_CONTRAINDICADO_CON)) {
          throw new AppError(
            422,
            'AUTOCONTRAINDICACION',
            'Un fármaco no puede ser contraindicado consigo mismo.',
          );
        }
        if (isUniqueViolation(error, IDX_CONTRAINDICADO_CON)) {
          throw new AppError(
            409,
            'ASIGNACION_DUPLICADA',
            'Ese fármaco ya figura como contraindicado.',
          );
        }
        throw error;
      }
    },

    async quitarContraindicadoCon(idFarmaco, idRelacionado) {
      const quitado = await repository.quitarContraindicadoCon(
        idFarmaco,
        idRelacionado,
      );
      if (!quitado) {
        throw new AppError(
          404,
          'CONTRAINDICACION_NO_ENCONTRADA',
          MENSAJE_CONTRAINDICACION,
        );
      }
    },
  };
}

async function exigirCondicionActiva(
  repository: CondicionRepository,
  idCondicion: string,
): Promise<void> {
  const condicion = await repository.obtenerActiva(idCondicion);
  if (!condicion) {
    throw new AppError(404, 'CONDICION_NO_ENCONTRADA', MENSAJE_CONDICION);
  }
}
