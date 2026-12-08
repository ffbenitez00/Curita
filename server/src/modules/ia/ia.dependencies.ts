import { db } from '../../db.js';
import { env } from '../../env.js';
import { historialService } from '../historial/historial.dependencies.js';
import { createUsuarioRolRepository } from '../usuario/usuarioRol.repository.js';
import { createRequireRolAsignadoIA } from './ia.roles.middleware.js';
import { createAsistenteService } from './asistente.service.js';
import { createImagenLoteService } from './imagen-lote.service.js';
import { createIaService } from './ia.service.js';
import { createPoliticaLimites } from './politicas/limites.js';
import { createGroqProveedor } from './proveedores/groq.proveedor.js';
import { createProveedorNoConfigurado } from './proveedores/no-configurado.js';
import { createRedaccionService } from './redaccion.service.js';
import { createResumenService } from './resumen.service.js';

const proveedor = env.ia.groqApiKey
  ? createGroqProveedor({
      apiKey: env.ia.groqApiKey,
      modelos: env.ia.modelos,
      timeoutMs: env.ia.timeoutMs,
      maxTokensSalida: env.ia.maxTokensSalida,
    })
  : createProveedorNoConfigurado();

export const iaService = createIaService({
  proveedor,
  limites: createPoliticaLimites(env.ia.limites),
  maxCaracteresEntrada: env.ia.maxCaracteresEntrada,
});

/** Feature del asistente: comparte el Hub, no comparte estado con las demas. */
export const asistenteService = createAsistenteService({ ia: iaService });

/** Feature de redaccion: misma cuota, prompt y propuesta independientes. */
export const redaccionService = createRedaccionService({ ia: iaService });

/** Feature de imagenes: usa el modelo de vision del Hub, sin persistir nada. */
export const imagenLoteService = createImagenLoteService({ ia: iaService });

/**
 * Feature de resumen: lee el historial con el service del dominio (mismo gate
 * de recepcion que la pantalla) y comparte solo el Hub con las demas.
 */
export const resumenService = createResumenService({
  ia: iaService,
  historial: historialService,
});

/** Roles asignados resueltos en BD; el cliente nunca los envía. */
export const requireRolAsignadoIA = createRequireRolAsignadoIA(
  createUsuarioRolRepository(db),
);
