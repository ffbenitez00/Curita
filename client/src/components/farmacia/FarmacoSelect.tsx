import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import type { FarmacoListado } from '@/types/farmaco';
import { etiquetaFarmaco } from '@/components/farmacia/etiquetaFarmaco';

type Props = {
  farmacos: FarmacoListado[];
  value: string;
  onChange: (valor: string) => void;
  busqueda: string;
  onBusqueda: (valor: string) => void;
  placeholder?: string;
  isDisabled?: boolean;
  errorMessage?: string;
};

export function FarmacoSelect({
  farmacos,
  value,
  onChange,
  busqueda,
  onBusqueda,
  placeholder = 'Seleccioná un fármaco',
  isDisabled,
  errorMessage,
}: Props) {
  return (
    <div className="space-y-2">
      <SearchField
        value={busqueda}
        onChange={onBusqueda}
        placeholder="Buscar fármacos…"
      />
      <Select
        name="idFarmaco"
        label="Fármaco"
        value={value}
        onChange={onChange}
        options={farmacos.map((farmaco) => ({
          value: farmaco.id,
          label: etiquetaFarmaco(farmaco),
        }))}
        placeholder={placeholder}
        isDisabled={isDisabled}
        errorMessage={errorMessage}
      />
    </div>
  );
}
