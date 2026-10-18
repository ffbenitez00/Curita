import { db } from '../../db.js';
import { createCondicionRepository } from './condicion.repository.js';
import { createCondicionService } from './condicion.service.js';

// Catalogo global de condiciones: sin `requireActor` de hospital, igual que
// `permiso`. El unico gate de las rutas es `authenticate` + `requirePermiso`.
export const condicionService = createCondicionService({
  repository: createCondicionRepository(db),
});
