import { UserRound } from 'lucide-react';

import { HistorialBox } from '@/components/historial/HistorialBox';
import { METADATOS_SECCIONES } from '@/components/historial/secciones';
import {
  calcularEdad,
  etiquetaSexo,
  formatearFechaHora,
  formatearFechaISO,
} from '@/lib/formatos';
import type { DatosPersonalesHistorial } from '@/types/historial';

type Props = {
  paciente: DatosPersonalesHistorial;
};

function Dato({ campo, valor }: { campo: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-wide text-primary-dark/50 uppercase">
        {campo}
      </dt>
      <dd className="mt-0.5 text-sm font-medium break-words text-primary-dark">
        {valor}
      </dd>
    </div>
  );
}

export function DatosPersonalesBox({ paciente }: Props) {
  const meta = METADATOS_SECCIONES.datos;
  const edad = calcularEdad(paciente.fechaNacimiento);
  const documento = paciente.numeroDocumento.toLocaleString('es-AR');

  return (
    <HistorialBox
      titulo={meta.titulo}
      descripcion={meta.descripcion}
      icono={UserRound}
    >
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Dato
          campo="Nombre completo"
          valor={`${paciente.apellido}, ${paciente.nombre}`}
        />
        <Dato campo="Documento" valor={documento} />
        <Dato
          campo="Fecha de nacimiento"
          valor={`${formatearFechaISO(paciente.fechaNacimiento)}${
            edad !== null ? ` (${edad} años)` : ''
          }`}
        />
        <Dato campo="Sexo" valor={etiquetaSexo(paciente.sexo)} />
        <Dato campo="Teléfono" valor={paciente.telefono ?? 'Sin dato'} />
        <Dato campo="Email" valor={paciente.email ?? 'Sin dato'} />
        <Dato campo="Domicilio" valor={paciente.domicilio ?? 'Sin dato'} />
        <Dato campo="Obra social" valor={paciente.obraSocial ?? 'Sin dato'} />
        <Dato
          campo="Paciente desde"
          valor={formatearFechaHora(paciente.fechaAltaPaciente)}
        />
      </dl>
    </HistorialBox>
  );
}
