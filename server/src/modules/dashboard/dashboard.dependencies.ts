import { db } from '../../db.js';
import { createRequireGlobalRole } from '../../middleware/authorize.js';
import { ROLES } from '../rol/rol.constants.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createDashboardRepository } from './dashboard.repository.js';
import { createDashboardService } from './dashboard.service.js';

export const dashboardService = createDashboardService({
  repository: createDashboardRepository(db),
});

export const dashboardRequireRole = createRequireGlobalRole(
  createUsuarioRolRepository(db),
)([ROLES.SUPER_ADMIN]);
