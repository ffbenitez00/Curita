import { Fragment, type ReactNode } from 'react';

import type { RutaIA } from '@/types/ia';

type Props = {
  contenido: string;
  /** Único origen de enlaces permitidos: lo filtró el servidor. */
  rutas: RutaIA[];
};

const ENLACE = /^\[([^\]]+)\]\(([^)]+)\)$/;
const ORDENADA = /^\s*\d+[.)]\s+(.*)$/;
const VIJETA = /^\s*[-*]\s+(.*)$/;
const TITULO = /^(#{1,4})\s+(.*)$/;

const URL_CRUDA = /https?:\/\/\S+/gi;

/**
 * Renderiza Markdown como nodos React: nunca inserta HTML del modelo.
 *
 * Los enlaces no se muestran como URLs ni como links: el texto de la sección
 * queda plano y la navegación la ofrece la fila de botones (`Accesos`), que está
 * validada contra el catálogo del servidor.
 */
function enLinea(texto: string, _rutas: RutaIA[], clave: string): ReactNode[] {
  const limpio = texto.replace(URL_CRUDA, '').replace(/[ \t]{2,}/g, ' ');
  const partes = limpio.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);

  return partes
    .filter((parte) => parte.length > 0)
    .map((parte, indice) => {
      const key = `${clave}-${indice}`;
      if (parte.startsWith('**') && parte.endsWith('**')) {
        return <strong key={key}>{parte.slice(2, -2)}</strong>;
      }
      if (parte.startsWith('`') && parte.endsWith('`')) {
        return (
          <code
            key={key}
            className="rounded bg-pale-grey px-1 py-0.5 text-[0.9em]"
          >
            {parte.slice(1, -1)}
          </code>
        );
      }
      const enlace = ENLACE.exec(parte);
      if (enlace) {
        // El modelo no pinta navegación: el texto de la sección queda plano y
        // el botón validado por el servidor se muestra debajo de la respuesta.
        return <Fragment key={key}>{enlace[1] ?? enlace[2] ?? ''}</Fragment>;
      }
      return <Fragment key={key}>{parte}</Fragment>;
    });
}

export function Markdown({ contenido, rutas }: Props) {
  // Historiales guardados antes de la normalización del servidor pueden traer
  // saltos escapados; se convierten acá también para no mostrar `\\n`.
  const lineas = contenido.replace(/\\+n/g, '\n').split(/\r?\n/);
  const bloques: ReactNode[] = [];
  let indice = 0;

  while (indice < lineas.length) {
    const linea = lineas[indice] ?? '';

    if (linea.trim().startsWith('```')) {
      const codigo: string[] = [];
      indice += 1;
      while (
        indice < lineas.length &&
        !lineas[indice]?.trim().startsWith('```')
      ) {
        codigo.push(lineas[indice] ?? '');
        indice += 1;
      }
      indice += 1;
      bloques.push(
        <pre
          key={`codigo-${indice}`}
          className="overflow-x-auto rounded-md bg-pale-grey p-3 text-xs"
        >
          <code>{codigo.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    if (linea.trim() === '') {
      indice += 1;
      continue;
    }

    const titulo = TITULO.exec(linea);
    if (titulo) {
      bloques.push(
        <p
          key={`titulo-${indice}`}
          className="font-semibold text-darkest-primary"
        >
          {enLinea(titulo[2] ?? '', rutas, `titulo-${indice}`)}
        </p>,
      );
      indice += 1;
      continue;
    }

    const ordenada = ORDENADA.exec(linea);
    if (ordenada) {
      const items: string[] = [];
      while (indice < lineas.length) {
        const item = ORDENADA.exec(lineas[indice] ?? '');
        if (!item) break;
        items.push(item[1] ?? '');
        indice += 1;
      }
      bloques.push(
        <ol
          key={`ol-${indice}`}
          className="list-inside list-decimal space-y-1 pl-1"
        >
          {items.map((item, posicion) => (
            <li key={posicion}>{enLinea(item, rutas, `ol-${posicion}`)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    const vijeta = VIJETA.exec(linea);
    if (vijeta) {
      const items: string[] = [];
      while (indice < lineas.length) {
        const item = VIJETA.exec(lineas[indice] ?? '');
        if (!item) break;
        items.push(item[1] ?? '');
        indice += 1;
      }
      bloques.push(
        <ul
          key={`ul-${indice}`}
          className="list-inside list-disc space-y-1 pl-1"
        >
          {items.map((item, posicion) => (
            <li key={posicion}>{enLinea(item, rutas, `ul-${posicion}`)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    bloques.push(
      <p key={`p-${indice}`} className="break-words whitespace-pre-wrap">
        {enLinea(linea, rutas, `p-${indice}`)}
      </p>,
    );
    indice += 1;
  }

  return <div className="space-y-2 text-sm leading-relaxed">{bloques}</div>;
}
