import {
  CalendarDays,
  FlaskConical,
  ReceiptText,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

export const SECCIONES_HISTORIAL = [
  'datos',
  'turnos',
  'estudios',
  'recetas',
] as const;

export type SeccionHistorial = (typeof SECCIONES_HISTORIAL)[number];

export type MetaSeccionHistorial = {
  id: SeccionHistorial;
  titulo: string;
  descripcion: string;
  icono: LucideIcon;
};

export const METADATOS_SECCIONES: Record<
  SeccionHistorial,
  MetaSeccionHistorial
> = {
  datos: {
    id: 'datos',
    titulo: 'Datos personales',
    descripcion: 'Identificación, contacto y cobertura del paciente.',
    icono: UserRound,
  },
  turnos: {
    id: 'turnos',
    titulo: 'Turnos y visitas',
    descripcion: 'Atenciones registradas en todos los hospitales.',
    icono: CalendarDays,
  },
  estudios: {
    id: 'estudios',
    titulo: 'Condiciones y estudios',
    descripcion:
      'Condiciones respaldadas por estudios y documentación cargada.',
    icono: FlaskConical,
  },
  recetas: {
    id: 'recetas',
    titulo: 'Recetas y retiros',
    descripcion: 'Prescripciones emitidas y dispensaciones registradas.',
    icono: ReceiptText,
  },
};
