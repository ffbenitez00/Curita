import { db, withTransaction } from '../../db.js';
import { createPacienteRepository } from './paciente.repository.js';
import { createPacienteService } from './paciente.service.js';
import type { PacienteTransactionRunner } from './paciente.service.js';

const transaction: PacienteTransactionRunner = (fn) =>
  withTransaction(async (tx) => fn({ paciente: createPacienteRepository(tx) }));

export const pacienteService = createPacienteService({
  repository: createPacienteRepository(db),
  transaction,
});
