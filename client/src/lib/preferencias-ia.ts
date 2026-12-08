import type {
  FormularioSugeridoIA,
  MensajeChatIA,
  MensajeHistorialIA,
} from '@/types/ia';

/**
 * Preferencias locales de IA. Todas las features arrancan activas: los roles
 * asignados y los permisos los decide el servidor en cada endpoint. Estos
 * valores solo muestran u ocultan las opciones en la UI; nunca habilitan acceso.
 */
const ASISTENTE_KEY = 'curita.ia.asistente.habilitado';
const REDACCION_KEY = 'curita.ia.redaccion.habilitado';
const IMAGEN_LOTES_KEY = 'curita.ia.imagen-lotes.habilitado';
const RESUMEN_KEY = 'curita.ia.resumen.habilitado';
const HISTORIAL_PREFIX = 'curita.ia.asistente.historial.';
const MAX_MENSAJES = 40;
const MAX_CARACTERES = 4000;
const MAX_RUTAS = 5;
const MAX_CAMPOS = 12;

const suscriptores = new Set<() => void>();

function claveHistorial(usuarioId: string): string {
  return `${HISTORIAL_PREFIX}${usuarioId}`;
}

function texto(valor: unknown, max: number): string | null {
  if (typeof valor !== 'string') return null;
  const recortado = valor.trim().slice(0, max);
  return recortado.length > 0 ? recortado : null;
}

/** Los ids se vuelven a validar contra el catálogo vigente al renderizar. */
function rutasDe(valor: unknown): string[] | undefined {
  if (!Array.isArray(valor)) return undefined;
  const rutas = valor
    .map((id) => texto(id, 120))
    .filter((id): id is string => id !== null)
    .slice(0, MAX_RUTAS);
  return rutas.length > 0 ? rutas : undefined;
}

/** Nombres de campos del catálogo: se vuelven a validar en cada petición. */
function camposDe(valor: unknown): string[] | undefined {
  if (!Array.isArray(valor)) return undefined;
  const campos = valor
    .map((nombre) => texto(nombre, 40))
    .filter((nombre): nombre is string => nombre !== null)
    .slice(0, MAX_CAMPOS);
  return campos.length > 0 ? campos : undefined;
}

function formularioDe(valor: unknown): FormularioSugeridoIA | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined;
  const registro = valor as Record<string, unknown>;
  const id = texto(registro.id, 40);
  const titulo = texto(registro.titulo, 100);
  const ruta = texto(registro.ruta, 120);
  if (!id || !titulo || !ruta) return undefined;
  return { id, titulo, ruta };
}

export function leerAsistenteHabilitado(): boolean {
  const guardado = localStorage.getItem(ASISTENTE_KEY);
  return guardado === null ? true : guardado === 'true';
}

export function escribirAsistenteHabilitado(habilitado: boolean): void {
  localStorage.setItem(ASISTENTE_KEY, String(habilitado));
  for (const suscriptor of suscriptores) suscriptor();
}

/** Activa por defecto; el botón solo aparece si la cuenta tiene rol MEDICO. */
export function leerRedaccionHabilitado(): boolean {
  const guardado = localStorage.getItem(REDACCION_KEY);
  return guardado === null ? true : guardado === 'true';
}

export function escribirRedaccionHabilitado(habilitado: boolean): void {
  localStorage.setItem(REDACCION_KEY, String(habilitado));
  for (const suscriptor of suscriptores) suscriptor();
}

/** Activa por defecto; requiere rol FARMACEUTA asignado y permiso de lote. */
export function leerImagenLotesHabilitado(): boolean {
  const guardado = localStorage.getItem(IMAGEN_LOTES_KEY);
  return guardado === null ? true : guardado === 'true';
}

export function escribirImagenLotesHabilitado(habilitado: boolean): void {
  localStorage.setItem(IMAGEN_LOTES_KEY, String(habilitado));
  for (const suscriptor of suscriptores) suscriptor();
}

/** Activa por defecto; requiere `historial.ver` para mostrar el bloque. */
export function leerResumenHabilitado(): boolean {
  const guardado = localStorage.getItem(RESUMEN_KEY);
  return guardado === null ? true : guardado === 'true';
}

export function escribirResumenHabilitado(habilitado: boolean): void {
  localStorage.setItem(RESUMEN_KEY, String(habilitado));
  for (const suscriptor of suscriptores) suscriptor();
}

/** Mantiene sincronizados el widget y Configuración sin Context. */
export function suscribirPreferenciasIA(suscriptor: () => void): () => void {
  suscriptores.add(suscriptor);
  return () => {
    suscriptores.delete(suscriptor);
  };
}

/** Historial aislado por usuario: otra feature de IA no comparte esta clave. */
export function leerHistorialAsistente(usuarioId: string): MensajeChatIA[] {
  try {
    const crudo = localStorage.getItem(claveHistorial(usuarioId));
    if (!crudo) return [];
    const parsed: unknown = JSON.parse(crudo);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (mensaje): mensaje is Record<string, unknown> =>
          typeof mensaje === 'object' &&
          mensaje !== null &&
          ((mensaje as Record<string, unknown>).rol === 'usuario' ||
            (mensaje as Record<string, unknown>).rol === 'asistente') &&
          typeof (mensaje as Record<string, unknown>).contenido === 'string',
      )
      .slice(-MAX_MENSAJES)
      .map((mensaje, indice) => {
        const rol = mensaje.rol as MensajeHistorialIA['rol'];
        const resultado: MensajeChatIA = {
          id: `${usuarioId}-${indice}`,
          rol,
          contenido: (mensaje.contenido as string).slice(0, MAX_CARACTERES),
        };
        const rutas = rutasDe(mensaje.rutas);
        if (rutas) resultado.rutas = rutas;
        const formulario = formularioDe(mensaje.formulario);
        if (formulario) resultado.formulario = formulario;
        const campos = camposDe(mensaje.faltan);
        if (campos) resultado.faltan = campos;
        return resultado;
      });
  } catch {
    return [];
  }
}

export function guardarHistorialAsistente(
  usuarioId: string,
  mensajes: readonly MensajeChatIA[],
): void {
  const recortados = mensajes.slice(-MAX_MENSAJES).map((mensaje) => {
    const guardado: MensajeChatIA = {
      id: mensaje.id,
      rol: mensaje.rol,
      contenido: mensaje.contenido.slice(0, MAX_CARACTERES),
    };
    const rutas = rutasDe(mensaje.rutas);
    if (rutas) guardado.rutas = rutas;
    if (mensaje.formulario) {
      guardado.formulario = {
        id: mensaje.formulario.id,
        titulo: mensaje.formulario.titulo,
        ruta: mensaje.formulario.ruta,
      };
    }
    const campos = camposDe(mensaje.faltan);
    if (campos) guardado.faltan = campos;
    return guardado;
  });
  localStorage.setItem(claveHistorial(usuarioId), JSON.stringify(recortados));
}

/** Sin usuario: borra todos los historiales del asistente en este navegador. */
export function limpiarHistorialAsistente(usuarioId?: string): void {
  if (usuarioId) {
    localStorage.removeItem(claveHistorial(usuarioId));
    return;
  }
  const claves: string[] = [];
  for (let indice = 0; indice < localStorage.length; indice += 1) {
    const clave = localStorage.key(indice);
    if (clave?.startsWith(HISTORIAL_PREFIX)) claves.push(clave);
  }
  for (const clave of claves) localStorage.removeItem(clave);
}
