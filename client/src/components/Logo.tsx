/**
 * Marca grafica de Curita.
 *
 * El asset vive en `public/logo/Curita.svg` y se referencia por URL para que
 * Vite lo sirva igual en dev, build y Storybook. El `img` es decorativo: el
 * texto "Curita" siempre acompana al logo, asi que el `alt` va vacio.
 */
type Props = {
  className?: string;
  classIcon?: string;
  withName?: boolean;
  withSubtitle?: boolean;
};

export function Logo({
  className,
  withName = false,
  withSubtitle = false,
}: Props) {
  return (
    <div className={`flex flex-col items-center gap-1 ${className}`}>
      <div className="flex flex-row items-center gap-1">
        <img src="/logo/CuritaIso.svg" alt="" className={'size-12'} />
        {withName ? (
          <img src="/logo/CuritaLogo.svg" alt="" className={'w-18'} />
        ) : (
          <></>
        )}
      </div>
      {withSubtitle ? (
        <div className="flex flex-col text-center text-xs font-semibold tracking-tight text-primary-dark">
          <span className="">Sistema Integrado de Atención</span>
          <span className="">Hospitalaria</span>
        </div>
      ) : (
        <></>
      )}
    </div>
  );
}
