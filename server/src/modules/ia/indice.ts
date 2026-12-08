import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Indice de la base de conocimiento del asistente.
 *
 * Los documentos son `.md` curados dentro de `modules/ia/conocimiento`. Se
 * valida el encabezado (`id`, `titulo`) y se descarta cualquier archivo que no
 * cumpla: la base es exactamente lo que revisamos en este repo.
 *
 * La busqueda es por tokens + metadatos (`permiso`). Esta capa es la unica que
 * sabe recuperar: mañana se puede reemplazar el scoring por embeddings sin
 * tocar el prompt ni las features.
 */

const DIRECTORIO = fileURLToPath(new URL('./conocimiento/', import.meta.url));

/** Normaliza acentos y casing para que "atención" y "atencion" coincidan. */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const STOPWORDS = new Set([
  'con',
  'como',
  'cual',
  'del',
  'desde',
  'donde',
  'los',
  'las',
  'mis',
  'para',
  'por',
  'que',
  'sin',
  'sus',
  'tus',
  'una',
  'uno',
  'unos',
]);

export function tokenizar(texto: string): string[] {
  return normalizar(texto)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3 && !STOPWORDS.has(token));
}

export type DocumentoConocimiento = {
  id: string;
  titulo: string;
  /** Permiso que habilita el documento; `null` = acceso general. */
  permiso: string | null;
  contenido: string;
  tokens: Set<string>;
  tituloTokens: Set<string>;
};

function parsear(crudo: string): {
  meta: Record<string, string>;
  contenido: string;
} {
  const lineas = crudo.split(/\r?\n/);
  const meta: Record<string, string> = {};
  let inicio = 0;

  if (lineas[0]?.trim() === '---') {
    let i = 1;
    for (; i < lineas.length; i += 1) {
      const linea = lineas[i] ?? '';
      if (linea.trim() === '---') {
        inicio = i + 1;
        break;
      }
      const separador = linea.indexOf(':');
      if (separador > 0) {
        meta[linea.slice(0, separador).trim()] = linea
          .slice(separador + 1)
          .trim();
      }
    }
  }

  return { meta, contenido: lineas.slice(inicio).join('\n').trim() };
}

function cargarDocumentos(): readonly DocumentoConocimiento[] {
  let archivos: string[];
  try {
    archivos = readdirSync(DIRECTORIO)
      .filter((nombre) => nombre.toLowerCase().endsWith('.md'))
      .sort();
  } catch (error) {
    // Sin base de conocimiento el asistente sigue funcionando con el catalogo
    // de rutas; avisamos para detectar una imagen de Docker incompleta.
    console.warn('[ia] no se pudo leer la base de conocimiento:', error);
    return [];
  }

  const documentos: DocumentoConocimiento[] = [];
  for (const archivo of archivos) {
    const { meta, contenido } = parsear(
      readFileSync(join(DIRECTORIO, archivo), 'utf8'),
    );
    // Validacion: un .md sin identificador, titulo o contenido no entra.
    if (!meta.id || !meta.titulo || contenido === '') continue;
    documentos.push({
      id: meta.id,
      titulo: meta.titulo,
      permiso: meta.permiso ? meta.permiso : null,
      contenido,
      tokens: new Set(tokenizar(contenido)),
      tituloTokens: new Set(tokenizar(meta.titulo)),
    });
  }
  return documentos;
}

export const DOCUMENTOS = cargarDocumentos();

export function documentosPermitidos(
  permisos: string[],
): readonly DocumentoConocimiento[] {
  return DOCUMENTOS.filter(
    (documento) =>
      documento.permiso === null || permisos.includes(documento.permiso),
  );
}

export function buscarConocimiento(
  pregunta: string,
  permisos: string[],
  limite = 4,
): readonly DocumentoConocimiento[] {
  const tokens = tokenizar(pregunta);
  if (tokens.length === 0) return [];

  const puntuados = documentosPermitidos(permisos)
    .map((documento) => {
      let puntos = 0;
      for (const token of tokens) {
        if (documento.tituloTokens.has(token)) puntos += 2;
        if (documento.tokens.has(token)) puntos += 1;
      }
      return { documento, puntos };
    })
    .filter((entrada) => entrada.puntos > 0);

  puntuados.sort((a, b) => b.puntos - a.puntos);
  return puntuados.slice(0, limite).map((entrada) => entrada.documento);
}
