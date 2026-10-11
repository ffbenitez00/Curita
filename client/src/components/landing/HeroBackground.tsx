import {
  Activity,
  Building2,
  CalendarClock,
  ClipboardList,
  Cross,
  HeartPulse,
  Pill,
  ShieldCheck,
  Stethoscope,
  Syringe,
  Thermometer,
  type LucideIcon,
} from 'lucide-react';

/** Animaciones disponibles para los iconos (definidas en `index.css`). */
type AnimacionIcono =
  'animate-hero-float' | 'animate-hero-float-alt' | 'animate-hero-pulse';

type Variante = 'light' | 'dark';

type IconoFlotante = {
  icon: LucideIcon;
  /** Posición, tamaño y visibilidad responsiva (clases Tailwind `absolute`). */
  className: string;
  /** Variante de animación. */
  animation: AnimacionIcono;
  /** Desfase para que no se muevan todos sincronizados. */
  timing?: string;
  /**
   * Duración del ciclo en segundos (define `--dur`, p. ej. `[--dur:5s]`).
   * Sin valor, usa el default de la animación.
   */
  velocidad?: string;
  /** Amplitud del desplazamiento (define `--dx`/`--dy`, p. ej. `[--dx:22px]`). */
  desplazamiento?: string;
  /** Opacidad base; también es el fallback con `prefers-reduced-motion`. */
  opacity?: string;
};

/**
 * Iconos del dominio que flotan detrás de las secciones. Para sumar, quitar o
 * ajustar un icono alcanza con editar este array: se importa el icono de
 * `lucide-react` y se define su posición (`className`), animación (`animation`),
 * desfase (`timing`), velocidad (`velocidad`) y amplitud (`desplazamiento`).
 * Cuanto menor el valor de `velocidad`, más rápido se mueve el icono.
 */
const ICONOS_FLOTANTES: IconoFlotante[] = [
  {
    icon: Stethoscope,
    className: 'top-[14%] left-[5%] size-8',
    animation: 'animate-hero-float',
    timing: '[animation-delay:0s]',
    velocidad: '[--dur:6s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: HeartPulse,
    className: 'top-[8%] left-[42%] size-10',
    animation: 'animate-hero-pulse',
    timing: '[animation-delay:1.2s]',
    velocidad: '[--dur:4.5s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: Pill,
    className: 'top-[26%] right-[10%] size-7',
    animation: 'animate-hero-float-alt',
    timing: '[animation-delay:0.6s]',
    velocidad: '[--dur:7.5s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: Syringe,
    className: 'top-[62%] left-[8%] hidden size-7 sm:block',
    animation: 'animate-hero-float',
    timing: '[animation-delay:1.2s]',
    velocidad: '[--dur:5.5s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: ClipboardList,
    className: 'bottom-[12%] left-[30%] hidden size-8 md:block',
    animation: 'animate-hero-pulse',
    timing: '[animation-delay:0.9s]',
    velocidad: '[--dur:8.5s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: Building2,
    className: 'right-[6%] bottom-[10%] size-10',
    animation: 'animate-hero-float-alt',
    timing: '[animation-delay:1.2s]',
    velocidad: '[--dur:6.5s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: ShieldCheck,
    className: 'top-[52%] right-[30%] hidden size-7 lg:block',
    animation: 'animate-hero-float',
    timing: '[animation-delay:0.3s]',
    velocidad: '[--dur:9s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: Activity,
    className: 'top-[70%] right-[8%] hidden size-8 sm:block',
    animation: 'animate-hero-pulse',
    timing: '[animation-delay:1.4s]',
    velocidad: '[--dur:5s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: Cross,
    className: 'top-[5%] right-[38%] hidden size-6 md:block',
    animation: 'animate-hero-float-alt',
    timing: '[animation-delay:1.5s]',
    velocidad: '[--dur:10s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: Thermometer,
    className: 'bottom-[24%] left-[16%] hidden size-7 lg:block',
    animation: 'animate-hero-float',
    timing: '[animation-delay:1.3s]',
    velocidad: '[--dur:7s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
  {
    icon: CalendarClock,
    className: 'bottom-[6%] left-[52%] hidden size-8 lg:block',
    animation: 'animate-hero-float-alt',
    timing: '[animation-delay:0.4s]',
    velocidad: '[--dur:6s]',
    desplazamiento: '[--dx:22px] [--dy:-10px]',
  },
];

/** Manchas de color suaves que dan profundidad sin competir con el contenido. */
const ORBES: Record<Variante, readonly string[]> = {
  light: [
    'absolute -top-24 -left-24 size-72 rounded-full bg-primary-lighter blur-3xl',
    'absolute top-1/3 -right-24 size-80 rounded-full bg-primary-light/50 blur-3xl',
    'absolute bottom-0 left-1/3 size-72 rounded-full bg-primary-lighter blur-3xl',
  ],
  dark: [
    'absolute -top-24 -left-24 size-72 rounded-full bg-primary-light/20 blur-3xl',
    'absolute top-1/3 -right-24 size-80 rounded-full bg-primary-lighter/15 blur-3xl',
    'absolute bottom-0 left-1/3 size-72 rounded-full bg-primary-light/20 blur-3xl',
  ],
};

type HeroBackgroundProps = {
  /**
   * `light` (default): iconos y orbes para fondos claros. `dark`: para
   * secciones con fondo oscuro (p. ej. `HowItWorks`).
   */
  variant?: Variante;
};

/**
 * Fondo decorativo reutilizable de la landing: orbes en la paleta de marca e
 * iconos del dominio flotando a baja opacidad. Es puramente visual: queda
 * fuera del árbol de accesibilidad y no captura interacciones.
 */
export function HeroBackground({ variant = 'light' }: HeroBackgroundProps) {
  const colorIconos =
    variant === 'dark' ? 'text-primary-light' : 'text-darkest-primary';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {ORBES[variant].map((orbe, index) => (
        <div key={index} className={orbe} />
      ))}

      {ICONOS_FLOTANTES.map((icono, index) => (
        <icono.icon
          key={index}
          className={`absolute ${colorIconos} ${icono.opacity ?? 'opacity-[0.08]'} ${icono.animation} ${icono.timing ?? ''} ${icono.velocidad ?? ''} ${icono.desplazamiento ?? ''} ${icono.className}`}
        />
      ))}
    </div>
  );
}
