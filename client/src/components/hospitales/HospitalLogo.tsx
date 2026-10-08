import { useState } from 'react';

import { urlLogo } from '@/lib/logo';

type Tamanos = { contenedor: string; imagen: string; iniciales: string };

const TAMANOS: Record<'sm' | 'md' | 'lg', Tamanos> = {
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
  /** Id del hospital: define el nombre del archivo (`{idHospital}.png`). */
  idHospital: string;
  /** Nombre del hospital, usado para las iniciales del fallback. */
  nombre: string;
  size?: 'sm' | 'md' | 'lg';
  /**
   * Qué mostrar cuando el archivo no existe o no carga: iniciales del nombre
   * (`iniciales`) o nada (`ocultar`).
   */
  fallback?: 'iniciales' | 'ocultar';
  className?: string;
};

/**
 * Logo institucional de un hospital (`/api/logos/{idHospital}.png`). Si el
 * archivo no existe, el `onError` del `img` deja que el fallback decida:
 * iniciales en un bloque suave, u ocultarlo por completo.
 */
export function HospitalLogo({
  idHospital,
  nombre,
  size = 'md',
  fallback = 'iniciales',
  className,
}: Props) {
  const [fallo, setFallo] = useState(false);
  const t = TAMANOS[size];

  if (!idHospital || fallo) {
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
      src={urlLogo(idHospital)}
      alt={`Logo de ${nombre}`}
      loading="lazy"
      onError={() => setFallo(true)}
      className={`shrink-0 object-contain ${t.imagen} ${className ?? ''}`}
    />
  );
}
