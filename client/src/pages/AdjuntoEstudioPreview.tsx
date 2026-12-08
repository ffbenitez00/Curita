import { Download, FileWarning, Loader2 } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router';

import { useAdjuntoEstudio } from '@/hooks/useEstudios';
import { mensajeDeError } from '@/lib/api-errors';

/**
 * Vista previa de un adjunto de estudio en una pestaña propia.
 *
 * Se llega desde el nombre del archivo en el detalle del estudio. El archivo es
 * privado, así que la página lo pide con el token del usuario (igual que la
 * descarga) y lo muestra desde un blob local: no hay enlaces públicos ni se
 * expone la ruta interna del servidor.
 */
export default function AdjuntoEstudioPreview() {
  const { idEstudio, idAdjunto } = useParams();
  const [searchParams] = useSearchParams();
  const nombre = searchParams.get('nombre') ?? 'Archivo del estudio';
  const {
    data: blob,
    isPending,
    isError,
    error,
  } = useAdjuntoEstudio(idEstudio ?? null, idAdjunto ?? null);
  // El blob se convierte en una URL local y se libera al desmontar la página.
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);

  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  const esImagen = blob?.type.startsWith('image/') ?? false;

  return (
    <div className="flex min-h-screen flex-col bg-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-pure-white px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs tracking-wide text-primary-dark/50 uppercase">
            Vista previa
          </p>
          <h1 className="truncate text-base font-semibold">{nombre}</h1>
        </div>
        {url ? (
          <a
            href={url}
            download={nombre}
            className="border-primary text-primary hover:bg-primary/5 inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition"
          >
            <Download className="size-4" aria-hidden="true" />
            Descargar
          </a>
        ) : null}
      </header>

      <main className="flex flex-1 items-center justify-center overflow-auto">
        {isPending ? (
          <p className="inline-flex items-center gap-2 text-sm text-primary-dark/70">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Cargando archivo…
          </p>
        ) : isError ? (
          <div className="max-w-md space-y-2 p-6 text-center">
            <FileWarning
              className="mx-auto size-8 text-amber-600"
              aria-hidden="true"
            />
            <p className="text-sm font-medium text-primary-dark">
              No se pudo abrir el archivo.
            </p>
            <p className="text-sm text-primary-dark/60">
              {mensajeDeError(error) ??
                'Volvé a intentarlo desde el detalle del estudio.'}
            </p>
          </div>
        ) : url && esImagen ? (
          <img
            src={url}
            alt={nombre}
            className="max-h-[calc(100vh-5rem)] max-w-full object-contain p-4"
          />
        ) : url ? (
          <iframe
            src={url}
            title={nombre}
            className="h-[calc(100vh-4.75rem)] w-full border-0"
          />
        ) : null}
      </main>
    </div>
  );
}
