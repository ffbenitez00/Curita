import { Button, Input, Spinner } from '@heroui/react';
import { Save } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import { FormField } from '@/components/ui/FormField';

const MAX = 300;

type Props = {
  /** Hospital al que pertenece la configuracion; `''` deshabilita el form. */
  hospitalId: string;
  /** Valor actual; `null` = sin configurar. */
  valorActual: number | null;
  isLoading: boolean;
  isSubmitting: boolean;
  /** Error del server (400/404/403), visible sin perder el valor. */
  errorMessage?: string;
  onGuardar: (minutosTolerancia: number) => void;
};

/**
 * Tolerancia de llegada a un turno, en minutos. Se arma como un campo más de
 * los filtros: el guardado es el icono dentro del propio input, con `hospitales.configurar`
 * sobre el hospital activo.
 */
export function ToleranciaForm({
  hospitalId,
  valorActual,
  isLoading,
  isSubmitting,
  errorMessage,
  onGuardar,
}: Props) {
  const [valor, setValor] = useState('');
  const [errorLocal, setErrorLocal] = useState<string | undefined>();
  const ultimoSincronizado = useRef<number | null | undefined>(undefined);

  // Sincroniza solo ante un cambio real del valor del server (no en cada
  // refetch con datos iguales), para no pisar lo que esta tipeando el usuario.
  useEffect(() => {
    if (valorActual === ultimoSincronizado.current) return;
    ultimoSincronizado.current = valorActual;
    setValor(valorActual === null ? '' : String(valorActual));
    setErrorLocal(undefined);
  }, [valorActual]);

  function handleSubmit(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!hospitalId) return;

    const texto = valor.trim();
    const numero = Number(texto);
    const valido = /^\d+$/.test(texto) && numero <= MAX;

    if (!valido) {
      setErrorLocal(
        texto
          ? `Entre 0 y ${MAX} minutos, números enteros.`
          : 'Ingresá los minutos de tolerancia.',
      );
      return;
    }

    setErrorLocal(undefined);
    onGuardar(numero);
  }

  const deshabilitado = isLoading || isSubmitting;

  return (
    <form onSubmit={handleSubmit} noValidate key={hospitalId}>
      <FormField
        name={`tolerancia-${hospitalId}`}
        label="Tolerancia (min)"
        description="0 desactiva la espera."
        isRequired
        errorMessage={errorLocal ?? errorMessage}
      >
        <div className="relative">
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX}
            step={1}
            value={valor}
            onChange={(evento) => {
              setValor(evento.target.value);
              setErrorLocal(undefined);
            }}
            disabled={deshabilitado}
            placeholder="Sin configurar"
            className="pr-10"
          />
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            isIconOnly
            className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md p-1 text-primary-dark/50 hover:text-primary-dark"
            isDisabled={deshabilitado || !hospitalId}
            aria-label="Guardar tolerancia"
          >
            {isSubmitting ? (
              <Spinner size="sm" color="current" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      </FormField>
    </form>
  );
}
