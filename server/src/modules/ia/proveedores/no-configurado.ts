import { AppError } from '../../../lib/http-error.js';
import type { ProveedorIA, ResultadoIA } from '../proveedor.js';

/**
 * Proveedor de reserva cuando falta `GROQ_API_KEY` (o el modelo de la tarea).
 *
 * Permite que el servidor arranque y que el resto del sistema funcione: los
 * endpoints de IA responden 503 con un codigo estable y la UI puede ocultar
 * las funciones en lugar de romperse.
 */
export function createProveedorNoConfigurado(): ProveedorIA {
  const noDisponible = () =>
    new AppError(
      503,
      'IA_NO_CONFIGURADA',
      'El servicio de IA no está configurado.',
    );

  return {
    nombre: 'no-configurado',
    configurado: false,
    soporta() {
      return false;
    },
    modeloDe() {
      return null;
    },
    async generarTexto() {
      throw noDisponible();
    },
    async generarEstructurado(): Promise<ResultadoIA<unknown>> {
      throw noDisponible();
    },
  };
}
