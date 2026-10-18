/**
 * Canal fuera de React para pedir un cambio de vista desde cualquier lugar
 * (p. ej. las CTAs de un Toast, que se renderizan en el contenedor de la raiz,
 * fuera del `VistaProvider`). El `VistaProvider` escucha el evento y aplica el
 * mismo `cambiarVista` que el selector del header.
 */
export const EVENTO_CAMBIAR_VISTA = 'curita:cambiar-vista';

export function solicitarCambioDeVista(idVista: string): void {
  window.dispatchEvent(
    new CustomEvent<string>(EVENTO_CAMBIAR_VISTA, { detail: idVista }),
  );
}
