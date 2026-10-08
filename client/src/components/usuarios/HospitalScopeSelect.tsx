import { Select } from '@/components/ui/Select';

type Props = {
  hospitales: { id: string; nombre: string }[];
  value: string;
  onChange: (idHospital: string) => void;
  isLoading?: boolean;
  className?: string;
};

/**
 * Selector de ambito hospitalario de la seccion. El `hospitalId` vive en la URL
 * para que el listado sea compartible y el boton atras del navegador funcione.
 */
export function HospitalScopeSelect({
  hospitales,
  value,
  onChange,
  isLoading = false,
  className,
}: Props) {
  if (hospitales.length <= 1) {
    return null;
  }

  return (
    <div className={className}>
      <Select
        name="hospitalId"
        label="Hospital"
        value={value}
        onChange={onChange}
        isDisabled={isLoading || hospitales.length === 0}
        placeholder="Elegí un hospital"
        options={hospitales.map((hospital) => ({
          value: hospital.id,
          label: hospital.nombre,
        }))}
      />
    </div>
  );
}
