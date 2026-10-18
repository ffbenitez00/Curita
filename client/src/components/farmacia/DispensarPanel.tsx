import { Button, Input } from '@heroui/react';
import { useState, type FormEvent } from 'react';

import { SearchField } from '@/components/ui/SearchField';
import { formatearFechaISO } from '@/lib/formatos';
import type { StockLote } from '@/types/lote';
import type { Paciente } from '@/types/paciente';
import type { RecetaListado } from '@/types/receta';

type Props = {
  /** Resultados de la búsqueda por DNI (paciente aún sin elegir). */
  pacientes: Paciente[];
  buscandoPacientes: boolean;
  /** `true` si ya se envió una búsqueda: distingue "sin resultados" de "sin buscar". */
  buscoPacientes: boolean;
  paciente: Paciente | null;
  onBuscar: (dni: string) => void;
  onSeleccionarPaciente: (paciente: Paciente) => void;
  onCambiarPaciente: () => void;
  /** Recetas `disponible` del paciente elegido. */
  recetas: RecetaListado[];
  cargandoRecetas: boolean;
  receta: RecetaListado | null;
  onSeleccionarReceta: (receta: RecetaListado) => void;
  /** Lotes con saldo del fármaco de la receta, ordenados por vencimiento. */
  lotes: StockLote[];
  cargandoLotes: boolean;
  lote: StockLote | null;
  onSeleccionarLote: (lote: StockLote) => void;
  enviando: boolean;
  errorMessage?: string;
  /** Cantidad validada contra el stock del lote y las pendientes de la receta. */
  onConfirmar: (cantidad: number) => void;
};

/**
 * Dispensación por DNI: elegir paciente → receta disponible → lote y cantidad.
 * Presentacional: todo el estado de servidor y de la mutación vive en la página.
 */
export function DispensarPanel({
  pacientes,
  buscandoPacientes,
  buscoPacientes,
  paciente,
  onBuscar,
  onSeleccionarPaciente,
  onCambiarPaciente,
  recetas,
  cargandoRecetas,
  receta,
  onSeleccionarReceta,
  lotes,
  cargandoLotes,
  lote,
  onSeleccionarLote,
  enviando,
  errorMessage,
  onConfirmar,
}: Props) {
  const [dni, setDni] = useState('');
  const [cantidad, setCantidad] = useState('');
  const [errorCantidad, setErrorCantidad] = useState<string>();

  const maximo =
    receta && lote
      ? Math.min(receta.unidadesPendientes ?? Infinity, lote.cantidadDisponible)
      : 0;

  // Al elegir otro lote se descarta la cantidad tipeada para el anterior.
  function elegirLote(fila: StockLote) {
    setCantidad('');
    setErrorCantidad(undefined);
    onSeleccionarLote(fila);
  }

  function handleConfirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!receta || !lote) return;

    const valor = Number(cantidad);
    if (!cantidad || !Number.isInteger(valor) || valor < 1) {
      setErrorCantidad('Ingresá un número entero mayor a cero.');
      return;
    }
    if (valor > maximo) {
      setErrorCantidad(`Podés dispensar hasta ${maximo} unidades.`);
      return;
    }

    setErrorCantidad(undefined);
    onConfirmar(valor);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Paso 1 · Paciente */}
      <section className="space-y-3 rounded-lg border border-border bg-pure-white p-4">
        <h2 className="text-xs font-semibold tracking-wide text-primary-dark/50 uppercase">
          Paso 1 · Paciente
        </h2>

        {paciente ? (
          <div className="space-y-1">
            <p className="font-medium">
              {paciente.apellido}, {paciente.nombre}
            </p>
            <p className="text-sm text-primary-dark/60">
              DNI {paciente.numeroDocumento}
            </p>
            <Button variant="ghost" size="sm" onPress={onCambiarPaciente}>
              Cambiar paciente
            </Button>
          </div>
        ) : (
          <>
            <SearchField
              value={dni}
              onChange={setDni}
              onSearch={onBuscar}
              placeholder="Buscar por DNI, nombre o apellido…"
              isLoading={buscandoPacientes}
            />
            {buscoPacientes && !buscandoPacientes && pacientes.length === 0 ? (
              <p className="text-sm text-primary-dark/60">
                No se encontró ningún paciente con ese DNI.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {pacientes.map((fila) => (
                  <li key={fila.idPersona}>
                    <button
                      type="button"
                      onClick={() => onSeleccionarPaciente(fila)}
                      className="hover:bg-primary/5 w-full px-1 py-2 text-left text-sm"
                    >
                      <span className="font-medium">
                        {fila.apellido}, {fila.nombre}
                      </span>
                      <span className="block text-primary-dark/60">
                        DNI {fila.numeroDocumento}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </section>

      {/* Paso 2 · Receta */}
      <section className="space-y-3 rounded-lg border border-border bg-pure-white p-4">
        <h2 className="text-xs font-semibold tracking-wide text-primary-dark/50 uppercase">
          Paso 2 · Receta
        </h2>

        {!paciente ? (
          <p className="text-sm text-primary-dark/60">
            Elegí un paciente para ver sus recetas disponibles.
          </p>
        ) : cargandoRecetas ? (
          <p className="text-sm text-primary-dark/60">Cargando recetas…</p>
        ) : recetas.length === 0 ? (
          <p className="text-sm text-primary-dark/60">
            El paciente no tiene recetas disponibles en este hospital.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {recetas.map((fila) => (
              <li key={fila.id}>
                <button
                  type="button"
                  onClick={() => onSeleccionarReceta(fila)}
                  className={`hover:bg-primary/5 w-full px-1 py-2 text-left text-sm ${
                    receta?.id === fila.id ? 'bg-primary/10' : ''
                  }`}
                >
                  <span className="font-medium">{fila.farmacoNombre}</span>
                  <span className="block text-primary-dark/60">
                    Pendientes: {fila.unidadesPendientes ?? 'sin tope'} · Vence{' '}
                    {formatearFechaISO(fila.fechaVencimiento)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Paso 3 · Lote y cantidad */}
      <section className="space-y-3 rounded-lg border border-border bg-pure-white p-4">
        <h2 className="text-xs font-semibold tracking-wide text-primary-dark/50 uppercase">
          Paso 3 · Lote y cantidad
        </h2>

        {!receta ? (
          <p className="text-sm text-primary-dark/60">
            Elegí una receta para ver el stock disponible.
          </p>
        ) : cargandoLotes ? (
          <p className="text-sm text-primary-dark/60">Cargando stock…</p>
        ) : lotes.length === 0 ? (
          <p className="text-sm text-primary-dark/60">
            No hay stock disponible de {receta.farmacoNombre}.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {lotes.map((fila) => (
                <li key={fila.id}>
                  <button
                    type="button"
                    onClick={() => elegirLote(fila)}
                    className={`hover:bg-primary/5 w-full px-1 py-2 text-left text-sm ${
                      lote?.id === fila.id ? 'bg-primary/10' : ''
                    }`}
                  >
                    <span className="font-medium">
                      Vence {formatearFechaISO(fila.fechaVencimiento)}
                    </span>
                    <span className="block text-primary-dark/60">
                      {fila.cantidadDisponible} unidades disponibles
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            {lote ? (
              <form
                onSubmit={handleConfirmar}
                className="space-y-3 border-t border-border pt-3"
                noValidate
              >
                <label className="block space-y-1 text-sm">
                  <span className="font-medium">Cantidad a dispensar</span>
                  <Input
                    type="number"
                    min={1}
                    max={maximo}
                    value={cantidad}
                    onChange={(e) => {
                      setCantidad(e.target.value);
                      setErrorCantidad(undefined);
                    }}
                    placeholder="1"
                    aria-label="Cantidad a dispensar"
                  />
                </label>

                {errorCantidad ? (
                  <p role="alert" className="text-sm text-red-600">
                    {errorCantidad}
                  </p>
                ) : errorMessage ? (
                  <p role="alert" className="text-sm text-red-600">
                    {errorMessage}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  variant="primary"
                  isDisabled={enviando}
                  className="w-full"
                >
                  {enviando ? 'Dispensando…' : 'Dispensar'}
                </Button>
              </form>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
