import { useState } from 'react';

import { urlLogo } from '@/lib/logo';

type Tamanos = { contenedor: string; imagen: string; iniciales: string };

const TAMANOS: Record<'xs' | 'sm' | 'md' | 'lg', Tamanos> = {
  xs: {
    contenedor: 'size-6 rounded-md',
    imagen: 'size-6 rounded-md',
    iniciales: 'text-[0.625rem]',
  },
  sm: {
    contenedor: 'size-9 rounded-lg',
    imagen: 'size-9 rounded-lg',
    iniciales: 'text-xs',
  },
  md: {
    contenedor: 'size-12 rounded-xl',
    imagen: 'size-12 rounded-xl',
    iniciales: 'text-base',
  },
  lg: {
    contenedor: 'size-20 rounded-2xl',
    imagen: 'size-20 rounded-2xl',
    iniciales: 'text-2xl',
  },
};

type Props = {
  /** URL opaca del logo devuelta por la API; `null` si no tiene. */
  logoUrl: string | null;
  /** Nombre del hospital, usado para las iniciales del fallback. */
  nombre: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  /**
   * Qué mostrar cuando el archivo no existe o no carga: iniciales del nombre
   * (`iniciales`) o nada (`ocultar`).
   */
  fallback?: 'iniciales' | 'ocultar';
  className?: string;
};

/**
 * Logo institucional de un hospital (`/api/logos/<token>/hospital-logo.png`).
 * Si el archivo no existe, el `onError` del `img` deja que el fallback decida:
 * iniciales en un bloque suave, u ocultarlo por completo.
 */
export function HospitalLogo({
  logoUrl,
  nombre,
  size = 'md',
  fallback = 'iniciales',
  className,
}: Props) {
  // Guardar la URL que falló (y no un booleano) hace que el fallback se
  // recupere solo si cambia la URL, por ejemplo al cargar el primer logo.
  const [urlFallida, setUrlFallida] = useState<string | null>(null);
  const src = urlLogo(logoUrl);
  const fallo = Boolean(src && urlFallida === src);
  const t = TAMANOS[size];

  if (!src || fallo) {
    if (fallback === 'ocultar') {
      return null;
    }
    const iniciales = nombre
      .split(/\s+/)
      .slice(0, 2)
      .map((palabra) => palabra[0]?.toUpperCase() ?? '')
      .join('');
    return (
      <div
        aria-hidden="true"
        className={`bg-primary/10 flex shrink-0 items-center justify-center font-semibold text-primary-dark ${t.contenedor} ${className ?? ''}`}
      >
        <span className={t.iniciales}>{iniciales}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`Logo de ${nombre}`}
      loading="lazy"
      onError={() => setUrlFallida(src)}
      className={`shrink-0 object-contain ${t.imagen} ${className ?? ''}`}
    />
  );
}
