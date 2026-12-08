import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Envuelve una tabla de HeroUI y avisa cuando su `ScrollContainer` tiene
 * columnas fuera del área visible. El degradado y el texto aparecen solo si
 * hay contenido oculto, y el degradado izquierda aparece al desplazarse.
 */
export function TableScrollHint({ children }: { children: ReactNode }) {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const [mostrarDerecha, setMostrarDerecha] = useState(false);
  const [mostrarIzquierda, setMostrarIzquierda] = useState(false);

  useEffect(() => {
    const raiz = contenedorRef.current;
    const scroller = raiz?.querySelector<HTMLElement>(
      '[data-slot="table-scroll-container"]',
    );
    if (!scroller) return;

    const actualizar = () => {
      const maximo = scroller.scrollWidth - scroller.clientWidth;
      const hayDesborde = maximo > 4;
      setMostrarDerecha(hayDesborde && scroller.scrollLeft < maximo - 4);
      setMostrarIzquierda(hayDesborde && scroller.scrollLeft > 4);
    };

    actualizar();
    scroller.addEventListener('scroll', actualizar, { passive: true });

    // El ancho cambia al cargar filas o al redimensionar la ventana.
    const observador = new ResizeObserver(actualizar);
    observador.observe(scroller);
    const contenido = scroller.firstElementChild;
    if (contenido) observador.observe(contenido);

    return () => {
      scroller.removeEventListener('scroll', actualizar);
      observador.disconnect();
    };
  }, []);

  return (
    <div>
      <div ref={contenedorRef} className="relative">
        {children}

        {mostrarIzquierda ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 rounded-l-lg"
            style={{
              background:
                'linear-gradient(to right, var(--color-pure-white) 15%, rgba(255,255,255,0.85) 55%, transparent)',
              boxShadow: 'inset 12px 0 16px -14px rgba(15,23,42,0.5)',
            }}
          >
            {/* <span className="absolute top-1/2 left-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-primary-dark/15 bg-pure-white text-primary-dark shadow-md">
              <ChevronLeft className="size-4" />
            </span> */}
          </div>
        ) : null}

        {mostrarDerecha ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 z-10 w-20 rounded-r-lg"
            style={{
              background:
                'linear-gradient(to left, var(--color-pure-white) 15%, rgba(255,255,255,0.85) 55%, transparent)',
              boxShadow: 'inset -12px 0 16px -14px rgba(15,23,42,0.5)',
            }}
          >
            {/* <span className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full border border-primary-dark/15 bg-pure-white text-primary-dark shadow-md">
              <ChevronRight className="size-4" />
            </span> */}
          </div>
        ) : null}
      </div>
      <div className="flex justify-center">
        {mostrarIzquierda || mostrarDerecha ? (
          <p className="mt-3 flex items-center justify-start text-sm font-medium text-primary-dark">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary-dark/15 bg-pale-grey px-3 py-1.5 shadow-sm">
              {mostrarIzquierda ? (
                <ChevronLeft className="size-4" aria-hidden="true" />
              ) : null}
              Deslizá para ver más columnas
              {mostrarDerecha ? (
                <ChevronRight className="size-4" aria-hidden="true" />
              ) : null}
            </span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
