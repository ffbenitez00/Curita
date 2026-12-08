import { FlaskConical } from 'lucide-react';

import { HistorialBox } from '@/components/historial/HistorialBox';
import { METADATOS_SECCIONES } from '@/components/historial/secciones';
import { formatearFechaISO } from '@/lib/formatos';
import { etiquetaEstadoEstudio, estiloEstadoEstudio } from '@/lib/estudios';
import type { CondicionHistorial, EstudioHistorial } from '@/types/historial';

type Props = {
  condiciones: CondicionHistorial[];
  estudios: EstudioHistorial[];
};

function ChipEstado({ estado }: { estado: EstudioHistorial['estado'] }) {
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${estiloEstadoEstudio(
        estado,
      )}`}
    >
      {etiquetaEstadoEstudio(estado)}
    </span>
  );
}

export function EstudiosCondicionesBox({ condiciones, estudios }: Props) {
  const meta = METADATOS_SECCIONES.estudios;

  return (
    <HistorialBox
      titulo={meta.titulo}
      descripcion={meta.descripcion}
      icono={FlaskConical}
      colapsable
      abiertoInicial={false}
    >
      {condiciones.length === 0 && estudios.length === 0 ? (
        <p className="rounded-lg bg-pale-grey/60 p-4 text-sm text-primary-dark/60">
          Sin condiciones ni estudios registrados.
        </p>
      ) : (
        <div className="space-y-5">
          <section>
            <h3 className="text-xs font-semibold tracking-wide text-primary-dark/60 uppercase">
              Condiciones
            </h3>
            {condiciones.length === 0 ? (
              <p className="mt-1 text-sm text-primary-dark/60">
                Sin condiciones respaldadas por estudios aceptados.
              </p>
            ) : (
              <ul className="mt-2 space-y-3">
                {condiciones.map((condicion) => (
                  <li
                    key={condicion.id}
                    className="break-inside-avoid rounded-lg border border-border p-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-medium">{condicion.nombre}</p>
                      {condicion.tipo ? (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700">
                          {condicion.tipo}
                        </span>
                      ) : null}
                    </div>
                    {condicion.descripcion ? (
                      <p className="mt-1 text-sm text-primary-dark/70">
                        {condicion.descripcion}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-primary-dark/50">
                      Respaldada por{' '}
                      {condicion.estudios
                        .map(
                          (estudio) =>
                            `${estudio.descripcion} (${formatearFechaISO(
                              estudio.fechaEstudio,
                            )})`,
                        )
                        .join(', ')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="text-xs font-semibold tracking-wide text-primary-dark/60 uppercase">
              Estudios
            </h3>
            {estudios.length === 0 ? (
              <p className="mt-1 text-sm text-primary-dark/60">
                Sin estudios registrados.
              </p>
            ) : (
              <ul className="mt-2 space-y-3">
                {estudios.map((estudio) => (
                  <li
                    key={estudio.id}
                    className="break-inside-avoid rounded-lg border border-border p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{estudio.descripcion}</p>
                        <p className="text-sm text-primary-dark/60">
                          {formatearFechaISO(estudio.fechaEstudio)}
                          {estudio.hospitalNombre
                            ? ` · ${estudio.hospitalNombre}`
                            : ''}
                          {estudio.cantidadAdjuntos > 0
                            ? ` · ${estudio.cantidadAdjuntos} adjunto${
                                estudio.cantidadAdjuntos === 1 ? '' : 's'
                              }`
                            : ''}
                        </p>
                      </div>
                      <ChipEstado estado={estudio.estado} />
                    </div>
                    {estudio.condiciones.length > 0 ? (
                      <p className="mt-2 text-xs text-primary-dark/60">
                        Condiciones:{' '}
                        {estudio.condiciones
                          .map((condicion) => condicion.nombre)
                          .join(', ')}
                      </p>
                    ) : null}
                    {estudio.observaciones ? (
                      <p className="mt-1 text-sm text-primary-dark/70">
                        {estudio.observaciones}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </HistorialBox>
  );
}
