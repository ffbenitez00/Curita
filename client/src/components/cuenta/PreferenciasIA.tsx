type Props = {
  asistenteHabilitado: boolean;
  onAsistenteChange: (habilitado: boolean) => void;
  redaccionHabilitada: boolean;
  onRedaccionChange: (habilitado: boolean) => void;
  /** Rol MEDICO asignado: sin él no se muestra la opción. */
  puedeRedactar: boolean;
  resumenHabilitado: boolean;
  onResumenChange: (habilitado: boolean) => void;
  /** Roles con `historial.ver`: sin ellos no se muestra la opción. */
  puedeResumir: boolean;
  imagenLotesHabilitada: boolean;
  onImagenLotesChange: (habilitado: boolean) => void;
  /** Rol FARMACEUTA asignado: sin él no se muestra la opción. */
  puedeLeerLotes: boolean;
};

/**
 * Preferencias locales de IA: arrancan activas. Los roles y permisos reales
 * los valida el servidor; acá solo se ocultan opciones que no corresponden.
 */
export function PreferenciasIA({
  asistenteHabilitado,
  onAsistenteChange,
  redaccionHabilitada,
  onRedaccionChange,
  puedeRedactar,
  resumenHabilitado,
  onResumenChange,
  puedeResumir,
  imagenLotesHabilitada,
  onImagenLotesChange,
  puedeLeerLotes,
}: Props) {
  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-pure-white p-4">
        <input
          type="checkbox"
          checked={asistenteHabilitado}
          onChange={(event) => onAsistenteChange(event.target.checked)}
          className="mt-0.5 size-4 accent-primary-dark"
        />
        <span className="space-y-1">
          <span className="block text-sm font-medium text-darkest-primary">
            Mostrar asistente de Curita
          </span>
          <span className="block text-sm text-primary-dark/60">
            Muestra un widget flotante en el dashboard para consultar cómo usar
            el sistema, acceder a secciones habilitadas y completar formularios
            abiertos. El historial queda en este navegador y se borra al cerrar
            sesión. El asistente no da consejos clínicos ni cambia permisos.
          </span>
        </span>
      </label>

      {puedeRedactar ? (
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-pure-white p-4">
          <input
            type="checkbox"
            checked={redaccionHabilitada}
            onChange={(event) => onRedaccionChange(event.target.checked)}
            className="mt-0.5 size-4 accent-primary-dark"
          />
          <span className="space-y-1">
            <span className="block text-sm font-medium text-darkest-primary">
              Proponer redacción de observaciones
            </span>
            <span className="block text-sm text-primary-dark/60">
              Muestra el botón «Mejorar redacción» al cerrar una atención. La
              propuesta aparece aparte: el texto original solo se reemplaza si
              primero lo revisás y elegís «Usar propuesta».
            </span>
          </span>
        </label>
      ) : null}

      {puedeResumir ? (
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-pure-white p-4">
          <input
            type="checkbox"
            checked={resumenHabilitado}
            onChange={(event) => onResumenChange(event.target.checked)}
            className="mt-0.5 size-4 accent-primary-dark"
          />
          <span className="space-y-1">
            <span className="block text-sm font-medium text-darkest-primary">
              Resumir el historial clínico
            </span>
            <span className="block text-sm text-primary-dark/60">
              Muestra la opción de generar un resumen sobre el historial del
              paciente. Se arma en el servidor con datos ya registrados, no
              reemplaza el historial y no agrega diagnósticos. Requiere poder
              ver el historial en este hospital.
            </span>
          </span>
        </label>
      ) : null}

      {puedeLeerLotes ? (
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-pure-white p-4">
          <input
            type="checkbox"
            checked={imagenLotesHabilitada}
            onChange={(event) => onImagenLotesChange(event.target.checked)}
            className="mt-0.5 size-4 accent-primary-dark"
          />
          <span className="space-y-1">
            <span className="block text-sm font-medium text-darkest-primary">
              Leer imágenes de lotes
            </span>
            <span className="block text-sm text-primary-dark/60">
              Muestra la opción de adjuntar una foto del remito al recibir
              stock. Los campos leídos se muestran para revisar y el fármaco se
              elige siempre manualmente. Si no hay modelo de visión, el
              formulario sigue funcionando sin lectura automática.
            </span>
          </span>
        </label>
      ) : null}

      <p className="text-xs text-primary-dark/50">
        Estas preferencias se guardan solo en este navegador y arrancan activas.
        Podés activarlas o desactivarlas cuando quieras. La disponibilidad final
        depende de tus roles y permisos, que revisa el servidor.
      </p>
    </div>
  );
}
