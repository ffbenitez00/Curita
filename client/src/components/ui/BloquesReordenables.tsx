import { Grip } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';

export type BloqueReordenable = {
  id: string;
  /** Nombre accesible del bloque (se usa en el botón de arrastre). */
  etiqueta: string;
  contenido: ReactNode;
};

type Props = {
  bloques: BloqueReordenable[];
  /** Persiste el orden en `localStorage` bajo esta clave. */
  storageKey?: string;
  /** Orden inicial cuando todavía no hay uno guardado. */
  ordenInicial?: string[];
  onOrdenChange?: (orden: string[]) => void;
  className?: string;
};

/** Deja solo ids válidos (sin duplicados) y agrega al final los que falten. */
function normalizarOrden(ids: string[], orden: string[] | null): string[] {
  const validos = new Set(ids);
  const base = (orden ?? []).filter(
    (id, indice, todos) => validos.has(id) && todos.indexOf(id) === indice,
  );
  const faltantes = ids.filter((id) => !base.includes(id));
  return [...base, ...faltantes];
}

function leerOrden(
  storageKey: string | undefined,
  ids: string[],
  ordenInicial: string[] | undefined,
): string[] {
  if (storageKey) {
    try {
      const guardado = localStorage.getItem(storageKey);
      if (guardado) {
        const parsed: unknown = JSON.parse(guardado);
        if (Array.isArray(parsed)) {
          return normalizarOrden(
            ids,
            parsed.filter((id): id is string => typeof id === 'string'),
          );
        }
      }
    } catch {
      // El orden local es best-effort; si falla se usa el inicial.
    }
  }
  return normalizarOrden(ids, ordenInicial ?? ids);
}

function moverItem(
  orden: string[],
  id: string,
  hacia: number,
): string[] | null {
  const desde = orden.indexOf(id);
  const hasta = desde + hacia;
  if (desde < 0 || hasta < 0 || hasta >= orden.length) return null;
  const siguiente = [...orden];
  siguiente.splice(desde, 1);
  siguiente.splice(hasta, 0, id);
  return siguiente;
}

/** Primer ancestro con scroll vertical propio (o `null` si scrollea la página). */
function buscarScroller(elemento: HTMLElement): HTMLElement | null {
  let actual = elemento.parentElement;
  while (actual) {
    const overflowY = getComputedStyle(actual).overflowY;
    if (overflowY === 'auto' || overflowY === 'scroll') return actual;
    actual = actual.parentElement;
  }
  return null;
}

/** Acerca el borde del contenedor cuando se arrastra cerca del límite. */
function autoScroll(evento: ReactPointerEvent<HTMLButtonElement>) {
  const margen = 56;
  const paso = 16;
  const scroller = buscarScroller(evento.currentTarget);

  if (scroller) {
    const rect = scroller.getBoundingClientRect();
    if (evento.clientY < rect.top + margen) {
      scroller.scrollBy({ top: -paso });
    } else if (evento.clientY > rect.bottom - margen) {
      scroller.scrollBy({ top: paso });
    }
    return;
  }

  if (evento.clientY < margen) {
    window.scrollBy(0, -paso);
  } else if (evento.clientY > window.innerHeight - margen) {
    window.scrollBy(0, paso);
  }
}

/**
 * Lista de bloques que el usuario puede reordenar arrastrando el handle de la
 * esquina. Pensada para reutilizarse en cualquier módulo: recibe contenido ya
 * renderizado y solo se ocupa del orden (y de recordarlo si se pasa
 * `storageKey`).
 *
 * El arrastre funciona con mouse y touch; el handle también responde a las
 * flechas arriba/abajo para que sea accesible por teclado.
 */
export function BloquesReordenables({
  bloques,
  storageKey,
  ordenInicial,
  onOrdenChange,
  className,
}: Props) {
  const idsKey = bloques.map((bloque) => bloque.id).join('|');
  const ids = useMemo(() => (idsKey ? idsKey.split('|') : []), [idsKey]);
  const porId = useMemo(
    () => new Map(bloques.map((bloque) => [bloque.id, bloque])),
    [bloques],
  );

  const [ordenEstado, setOrdenEstado] = useState<string[]>(() =>
    leerOrden(storageKey, ids, ordenInicial),
  );
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const [anuncio, setAnuncio] = useState('');

  // El orden se deriva de los bloques actuales: si cambian los ids (otro
  // paciente, otro módulo) se conservan los conocidos y se agregan los nuevos
  // al final, sin necesidad de sincronizar estado en un efecto.
  const orden = useMemo(
    () => normalizarOrden(ids, ordenEstado),
    [ids, ordenEstado],
  );

  useEffect(() => {
    if (arrastrando || !storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(orden));
    } catch {
      // Persistencia local best-effort.
    }
  }, [orden, arrastrando, storageKey]);

  const onOrdenChangeRef = useRef(onOrdenChange);
  const ordenInicialRef = useRef(orden);

  useEffect(() => {
    onOrdenChangeRef.current = onOrdenChange;
  }, [onOrdenChange]);

  useEffect(() => {
    if (orden === ordenInicialRef.current) return;
    onOrdenChangeRef.current?.(orden);
  }, [orden]);

  function iniciarArrastre(
    evento: ReactPointerEvent<HTMLButtonElement>,
    id: string,
  ) {
    if (evento.pointerType === 'mouse' && evento.button !== 0) return;
    evento.currentTarget.setPointerCapture(evento.pointerId);
    setArrastrando(id);
  }

  function moverArrastre(evento: ReactPointerEvent<HTMLButtonElement>) {
    if (!arrastrando) return;
    evento.preventDefault();
    autoScroll(evento);
    const elemento = document
      .elementFromPoint(evento.clientX, evento.clientY)
      ?.closest<HTMLElement>('[data-bloque-id]');
    const destino = elemento?.dataset.bloqueId;
    if (!destino || destino === arrastrando) return;

    setOrdenEstado((previo) => {
      const desde = previo.indexOf(arrastrando);
      const hasta = previo.indexOf(destino);
      if (desde < 0 || hasta < 0 || desde === hasta) return previo;
      const siguiente = [...previo];
      siguiente.splice(desde, 1);
      siguiente.splice(hasta, 0, arrastrando);
      return siguiente;
    });
  }

  function terminarArrastre(evento: ReactPointerEvent<HTMLButtonElement>) {
    if (evento.currentTarget.hasPointerCapture(evento.pointerId)) {
      evento.currentTarget.releasePointerCapture(evento.pointerId);
    }
    setArrastrando(null);
  }

  function moverConTeclado(
    evento: ReactKeyboardEvent<HTMLButtonElement>,
    id: string,
  ) {
    const hacia =
      evento.key === 'ArrowUp' ? -1 : evento.key === 'ArrowDown' ? 1 : 0;
    if (hacia === 0) return;
    evento.preventDefault();

    const siguiente = moverItem(orden, id, hacia);
    if (!siguiente) return;
    const posicion = siguiente.indexOf(id) + 1;
    const bloque = porId.get(id);
    setOrdenEstado(siguiente);
    setAnuncio(
      `${bloque?.etiqueta ?? 'Bloque'} movido a la posición ${posicion} de ${siguiente.length}.`,
    );
  }

  const reordenable = orden.length > 1;

  return (
    <div
      className={`relative space-y-4 ${arrastrando ? 'select-none' : ''} ${className ?? ''}`}
    >
      {orden.map((id) => {
        const bloque = porId.get(id);
        if (!bloque) return null;
        const activo = arrastrando === id;

        return (
          <div
            key={id}
            data-bloque-id={id}
            className={`group relative transition-shadow ${
              activo ? 'z-20' : ''
            }`}
          >
            {reordenable ? (
              <div className="absolute -top-3 right-4 z-10 print:hidden">
                <button
                  type="button"
                  aria-label={`Reordenar ${bloque.etiqueta}. Arrastrá o usá las flechas arriba y abajo.`}
                  title="Arrastrá para reordenar (o usá las flechas ↑ ↓)"
                  onPointerDown={(evento) => iniciarArrastre(evento, id)}
                  onPointerMove={moverArrastre}
                  onPointerUp={terminarArrastre}
                  onPointerCancel={terminarArrastre}
                  onKeyDown={(evento) => moverConTeclado(evento, id)}
                  className={`flex size-7 cursor-grab touch-none items-center justify-center rounded-full border bg-pure-white shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark active:cursor-grabbing ${
                    activo
                      ? 'border-primary-dark text-primary-dark ring-2 ring-primary-dark/20'
                      : 'border-border text-primary-dark/50 hover:text-primary-dark'
                  }`}
                >
                  <Grip className="size-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}

            <div className={`transition-opacity ${activo ? 'opacity-70' : ''}`}>
              {bloque.contenido}
            </div>
          </div>
        );
      })}

      <span className="sr-only" aria-live="polite">
        {anuncio}
      </span>
    </div>
  );
}
