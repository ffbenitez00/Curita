/**
 * Marca grafica de Curita.
 *
 * El asset vive en `public/logo/Curita.svg` y se referencia por URL para que
 * Vite lo sirva igual en dev, build y Storybook. El `img` es decorativo: el
 * texto "Curita" siempre acompana al logo, asi que el `alt` va vacio.
 */
type Props = {
  className?: string;
};

export function Logo({ className }: Props) {
  return <img src="/logo/Curita.svg" alt="" className={className} />;
}
