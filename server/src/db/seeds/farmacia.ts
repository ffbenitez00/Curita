/**
 * Catalogo de farmacia: principios activos, excipientes, farmacos y las tablas
 * puente que los relacionan.
 *
 * Los nombres comerciales y las concentraciones son de ejemplo, no un vademecum.
 * Sirven para que la pantalla de farmacia tenga datos con los que trabajar.
 *
 * El catalogo (`principio_activo`, `excipiente`, `farmaco` y sus puentes) es
 * global: el mismo farmaco se dispensa en cualquier hospital. El stock, en
 * cambio, es de cada farmacia: por eso `LOTES_SEED` reparte lotes por hospital.
 */

import { HOSPITALES_SEED } from '../seed-data.js';

export type PrincipioActivoSeed = {
  codigoAtc: string;
  nombreGenerico: string;
  nombreQuimico: string;
};

export type ExcipienteSeed = {
  nombreGenerico: string;
  nombreQuimico: string;
};

export type FarmacoSeed = {
  nombreComercial: string;
  presentacion: string;
  cantidad: number;
  unidad: string;
  laboratorio: string;
  /** Nombre generico del principio activo. */
  principioActivo: string;
  /** Excipientes del farmaco, como `[nombreGenerico, funcion]`. */
  excipientes: Array<[nombreGenerico: string, funcion: string]>;
  /** Condiciones de salud en las que esta contraindicado, por nombre. */
  contraindicadoEn: string[];
  /** Farmacos con los que esta contraindicado, por nombre comercial. */
  contraindicadoCon: string[];
};

export const PRINCIPIOS_ACTIVOS_SEED = [
  {
    codigoAtc: 'N02BE01',
    nombreGenerico: 'Paracetamol',
    nombreQuimico: 'N-acetilparaminofenol',
  },
  {
    codigoAtc: 'N02CC01',
    nombreGenerico: 'Ibuprofeno',
    nombreQuimico: '2-(4-isobutilfenil)propanoico',
  },
  {
    codigoAtc: 'J01DD02',
    nombreGenerico: 'Trimetoprima',
    nombreQuimico: '5-(3,4,5-trimetoxibenzil)pirimidina-2,4-diamina',
  },
  {
    codigoAtc: 'J01EE01',
    nombreGenerico: 'Amoxicilina',
    nombreQuimico: '4-amino-3,5-dimetoxifenil-2-etilpenicilina',
  },
  {
    codigoAtc: 'N02BB02',
    nombreGenerico: 'Dipirona',
    nombreQuimico: 'Metamizol sodico',
  },
  {
    codigoAtc: 'A02BC01',
    nombreGenerico: 'Omeprazol',
    nombreQuimico: 'Benzimidazol sulfinilado',
  },
  {
    codigoAtc: 'C09CA01',
    nombreGenerico: 'Losartan',
    nombreQuimico: 'Antagonista de receptores AT1 de angiotensina II',
  },
  {
    codigoAtc: 'A10BA02',
    nombreGenerico: 'Metformina',
    nombreQuimico: 'Biguanida',
  },
  {
    codigoAtc: 'R03AC02',
    nombreGenerico: 'Salbutamol',
    nombreQuimico: 'Agonista beta-2 adrenergico',
  },
  {
    codigoAtc: 'N02BA01',
    nombreGenerico: 'Acido acetilsalicilico',
    nombreQuimico: 'Acido 2-acetoxibenzoico',
  },
  {
    codigoAtc: 'J01CR02',
    nombreGenerico: 'Amoxicilina + Acido clavulanico',
    nombreQuimico: 'Penicilina semisintetica y betalactamico',
  },
] satisfies PrincipioActivoSeed[];

export const EXCIPIENTES_SEED = [
  {
    nombreGenerico: 'Lactosa',
    nombreQuimico: 'Lactosa monohidratada',
  },
  {
    nombreGenerico: 'Almidon de maiz',
    nombreQuimico: 'Amidon de maiz (Ma)',
  },
  {
    nombreGenerico: 'Estearato de magnesio',
    nombreQuimico: 'Estearato de magnesio',
  },
  {
    nombreGenerico: 'Celulosa microcristalina',
    nombreQuimico: 'Celulosa microcristalina (E460i)',
  },
  {
    nombreGenerico: 'Croscarmelosa sodica',
    nombreQuimico: 'Croscarmelosa sodica (E468)',
  },
  {
    nombreGenerico: 'Dioxido de titanio',
    nombreQuimico: 'Dioxido de titanio (E171)',
  },
  {
    nombreGenerico: 'Talco',
    nombreQuimico: 'Silicato de magnesio hidratado',
  },
  {
    nombreGenerico: 'Povidona',
    nombreQuimico: 'Polivinilpirrolidona (E1201)',
  },
  {
    nombreGenerico: 'Hipromelosa',
    nombreQuimico: 'Hidroxipropilmetilcelulosa (E464)',
  },
] satisfies ExcipienteSeed[];

export const FARMACOS_SEED = [
  {
    nombreComercial: 'Paracetamol 500 mg',
    presentacion: 'Comprimidos',
    cantidad: 500,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Paracetamol',
    excipientes: [
      ['Almidon de maiz', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: ['Fiebre'],
    contraindicadoCon: ['Ibuprofeno 400 mg'],
  },
  {
    nombreComercial: 'Ibuprofeno 400 mg',
    presentacion: 'Comprimidos',
    cantidad: 400,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Ibuprofeno',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Asma'],
    contraindicadoCon: ['Paracetamol 500 mg'],
  },
  {
    nombreComercial: 'Amoxicilina 500 mg',
    presentacion: 'Capsulas',
    cantidad: 500,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Trimetoprima 160 mg',
    presentacion: 'Comprimidos',
    cantidad: 160,
    unidad: 'mg',
    laboratorio: 'Lab C',
    principioActivo: 'Trimetoprima',
    excipientes: [
      ['Almidon de maiz', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Dipirona 500 mg',
    presentacion: 'Comprimidos',
    cantidad: 500,
    unidad: 'mg',
    laboratorio: 'Lab C',
    principioActivo: 'Dipirona',
    excipientes: [
      ['Celulosa microcristalina', 'Excipiente'],
      ['Povidona', 'Aglutinante'],
    ],
    contraindicadoEn: ['Hipotension arterial'],
    contraindicadoCon: ['Losartan 50 mg'],
  },
  {
    nombreComercial: 'Losartan 50 mg',
    presentacion: 'Comprimidos',
    cantidad: 50,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Losartan',
    excipientes: [
      ['Lactosa', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: ['Embarazo'],
    contraindicadoCon: ['Dipirona 500 mg'],
  },
  {
    nombreComercial: 'Omeprazol 20 mg',
    presentacion: 'Capsulas',
    cantidad: 20,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Omeprazol',
    excipientes: [
      ['Croscarmelosa sodica', 'Disgregante'],
      ['Povidona', 'Aglutinante'],
    ],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Metformina 850 mg',
    presentacion: 'Comprimidos',
    cantidad: 850,
    unidad: 'mg',
    laboratorio: 'Lab D',
    principioActivo: 'Metformina',
    excipientes: [
      ['Celulosa microcristalina', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: ['Insuficiencia renal'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Salbutamol 100 mcg',
    presentacion: 'Aerosol para inhalacion',
    cantidad: 100,
    unidad: 'mcg',
    laboratorio: 'Lab E',
    principioActivo: 'Salbutamol',
    excipientes: [],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Acido acetilsalicilico 100 mg',
    presentacion: 'Comprimidos',
    cantidad: 100,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Acido acetilsalicilico',
    excipientes: [
      ['Almidon de maiz', 'Excipiente'],
      ['Celulosa microcristalina', 'Excipiente'],
    ],
    contraindicadoEn: ['Ulcera peptica', 'Hemorragia gastrointestinal'],
    contraindicadoCon: ['Ibuprofeno 400 mg'],
  },
  {
    nombreComercial: 'Amoxicilina + Acido clavulanico 875/125 mg',
    presentacion: 'Comprimidos',
    cantidad: 875,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina + Acido clavulanico',
    excipientes: [
      ['Celulosa microcristalina', 'Excipiente'],
      ['Hipromelosa', 'Recubrimiento'],
    ],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Paracetamol 1 g',
    presentacion: 'Comprimidos',
    cantidad: 1000,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Paracetamol',
    excipientes: [
      ['Almidon de maiz', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Paracetamol 120 mg/5 ml',
    presentacion: 'Jarabe',
    cantidad: 120,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Paracetamol',
    excipientes: [['Hipromelosa', 'Saborizante']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Ibuprofeno 600 mg',
    presentacion: 'Comprimidos',
    cantidad: 600,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Ibuprofeno',
    excipientes: [
      ['Celulosa microcristalina', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: ['Ulcera peptica'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Ibuprofeno 100 mg/5 ml',
    presentacion: 'Suspension',
    cantidad: 100,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Ibuprofeno',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Asma'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Amoxicilina 250 mg/5 ml',
    presentacion: 'Suspension',
    cantidad: 250,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Amoxicilina 1 g',
    presentacion: 'Comprimidos',
    cantidad: 1000,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina',
    excipientes: [['Celulosa microcristalina', 'Excipiente']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: ['Amoxicilina + Acido clavulanico 875/125 mg'],
  },
  {
    nombreComercial: 'Trimetoprima 80 mg',
    presentacion: 'Comprimidos',
    cantidad: 80,
    unidad: 'mg',
    laboratorio: 'Lab C',
    principioActivo: 'Trimetoprima',
    excipientes: [
      ['Almidon de maiz', 'Excipiente'],
      ['Talco', 'Lubificante'],
    ],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Trimetoprima 200 mg',
    presentacion: 'Comprimidos',
    cantidad: 200,
    unidad: 'mg',
    laboratorio: 'Lab C',
    principioActivo: 'Trimetoprima',
    excipientes: [['Almidon de maiz', 'Excipiente']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Dipirona 1 g',
    presentacion: 'Comprimidos',
    cantidad: 1000,
    unidad: 'mg',
    laboratorio: 'Lab C',
    principioActivo: 'Dipirona',
    excipientes: [
      ['Celulosa microcristalina', 'Excipiente'],
      ['Povidona', 'Aglutinante'],
    ],
    contraindicadoEn: ['Hipotension arterial'],
    contraindicadoCon: ['Losartan 50 mg'],
  },
  {
    nombreComercial: 'Losartan 100 mg',
    presentacion: 'Comprimidos',
    cantidad: 100,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Losartan',
    excipientes: [
      ['Lactosa', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: ['Embarazo'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Losartan 25 mg',
    presentacion: 'Comprimidos',
    cantidad: 25,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Losartan',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Embarazo'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Omeprazol 40 mg',
    presentacion: 'Capsulas',
    cantidad: 40,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Omeprazol',
    excipientes: [['Croscarmelosa sodica', 'Disgregante']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Omeprazol 10 mg',
    presentacion: 'Capsulas',
    cantidad: 10,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Omeprazol',
    excipientes: [['Povidona', 'Aglutinante']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Metformina 500 mg',
    presentacion: 'Comprimidos',
    cantidad: 500,
    unidad: 'mg',
    laboratorio: 'Lab D',
    principioActivo: 'Metformina',
    excipientes: [['Celulosa microcristalina', 'Excipiente']],
    contraindicadoEn: ['Insuficiencia renal'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Metformina 1000 mg',
    presentacion: 'Comprimidos',
    cantidad: 1000,
    unidad: 'mg',
    laboratorio: 'Lab D',
    principioActivo: 'Metformina',
    excipientes: [
      ['Celulosa microcristalina', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: ['Insuficiencia renal'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Salbutamol 200 mcg',
    presentacion: 'Aerosol para inhalacion',
    cantidad: 200,
    unidad: 'mcg',
    laboratorio: 'Lab E',
    principioActivo: 'Salbutamol',
    excipientes: [],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Salbutamol 2 mg/5 ml',
    presentacion: 'Jarabe',
    cantidad: 2,
    unidad: 'mg',
    laboratorio: 'Lab E',
    principioActivo: 'Salbutamol',
    excipientes: [['Hipromelosa', 'Saborizante']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Acido acetilsalicilico 500 mg',
    presentacion: 'Comprimidos',
    cantidad: 500,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Acido acetilsalicilico',
    excipientes: [['Almidon de maiz', 'Excipiente']],
    contraindicadoEn: ['Ulcera peptica', 'Hemorragia gastrointestinal'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Amoxicilina + Acido clavulanico 500/125 mg',
    presentacion: 'Comprimidos',
    cantidad: 500,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina + Acido clavulanico',
    excipientes: [['Celulosa microcristalina', 'Excipiente']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Amoxicilina + Acido clavulanico 600 mg',
    presentacion: 'Suspension',
    cantidad: 600,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina + Acido clavulanico',
    excipientes: [['Hipromelosa', 'Saborizante']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: [],
  },
] satisfies FarmacoSeed[];

export type EstadoLoteSeed = 'disponible' | 'vencido' | 'consumido';

/**
 * Lote de ejemplo con stock en un hospital. `id` es fijo: como la PK es un
 * `uuid` random, el seed no tiene una clave natural para reconocer un lote ya
 * sembrado, asi que lo identifica por su propio `id` con `onConflictDoNothing`.
 *
 * `cantidadDisponible` no se declara: el lote arranca con todo su `cantidad` y
 * solo baja si hay `retiroInicial` (o si una receta del seed retira contra el).
 */
export type LoteSeed = {
  id: string;
  /** Nombre exacto del hospital en `hospital.nombre`. */
  hospital: string;
  /** Nombre comercial del farmaco en `farmaco.nombre_comercial`. */
  farmaco: string;
  /** Fecha ISO (`YYYY-MM-DD`) o `null`. */
  fechaFabricacion: string | null;
  fechaVencimiento: string | null;
  cantidad: number;
  /** Estado vigente con el que nace el lote. */
  estado: EstadoLoteSeed;
  /**
   * Retiro sin receta que descuenta stock al sembrar. Es lo que deja un lote
   * `consumido` en cero y explica el saldo de los demas. Ausente cuando el lote
   * arranca con todo su stock.
   */
  retiroInicial?: {
    id: string;
    cantidad: number;
    fechaRetiro: string;
    observacion: string;
  };
};

const H0 = HOSPITALES_SEED[0].nombre;
const H1 = HOSPITALES_SEED[1].nombre;
const H2 = HOSPITALES_SEED[2].nombre;
const H3 = HOSPITALES_SEED[3].nombre;
const H4 = HOSPITALES_SEED[4].nombre;

export const LOTES_SEED: LoteSeed[] = [
  // Hospital 0: el del farmaceutico demo, con stock de sobra para dispensar.
  {
    id: '10000000-0000-4000-8000-000000000001',
    hospital: H0,
    farmaco: 'Paracetamol 500 mg',
    fechaFabricacion: '2026-01-15',
    fechaVencimiento: '2027-01-15',
    cantidad: 200,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    hospital: H0,
    farmaco: 'Ibuprofeno 400 mg',
    fechaFabricacion: '2026-02-01',
    fechaVencimiento: '2027-02-01',
    cantidad: 50,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    hospital: H0,
    farmaco: 'Amoxicilina 500 mg',
    fechaFabricacion: '2024-09-01',
    fechaVencimiento: '2025-09-01',
    cantidad: 30,
    estado: 'vencido',
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    hospital: H0,
    farmaco: 'Omeprazol 20 mg',
    fechaFabricacion: '2025-06-01',
    fechaVencimiento: '2027-06-01',
    cantidad: 60,
    estado: 'consumido',
    retiroInicial: {
      id: '20000000-0000-4000-8000-000000000001',
      cantidad: 60,
      fechaRetiro: '2026-08-20',
      observacion: 'Consumo total del lote',
    },
  },
  // Hospitales 1 a 4: al menos un lote cada uno para que su farmacia no este vacia.
  {
    id: '10000000-0000-4000-8000-000000000005',
    hospital: H1,
    farmaco: 'Losartan 50 mg',
    fechaFabricacion: '2026-03-01',
    fechaVencimiento: '2027-04-01',
    cantidad: 40,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000006',
    hospital: H1,
    farmaco: 'Dipirona 500 mg',
    fechaFabricacion: '2024-08-01',
    fechaVencimiento: '2025-08-01',
    cantidad: 25,
    estado: 'vencido',
  },
  {
    id: '10000000-0000-4000-8000-000000000007',
    hospital: H2,
    farmaco: 'Metformina 850 mg',
    fechaFabricacion: '2026-04-01',
    fechaVencimiento: '2027-09-01',
    cantidad: 80,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000008',
    hospital: H2,
    farmaco: 'Salbutamol 100 mcg',
    fechaFabricacion: '2026-01-01',
    fechaVencimiento: '2027-03-01',
    cantidad: 15,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000009',
    hospital: H3,
    farmaco: 'Trimetoprima 160 mg',
    fechaFabricacion: '2026-05-01',
    fechaVencimiento: '2027-07-01',
    cantidad: 20,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000010',
    hospital: H3,
    farmaco: 'Acido acetilsalicilico 100 mg',
    fechaFabricacion: '2024-11-01',
    fechaVencimiento: '2025-11-01',
    cantidad: 35,
    estado: 'vencido',
  },
  {
    id: '10000000-0000-4000-8000-000000000011',
    hospital: H4,
    farmaco: 'Amoxicilina + Acido clavulanico 875/125 mg',
    fechaFabricacion: '2026-02-15',
    fechaVencimiento: '2027-05-01',
    cantidad: 10,
    estado: 'disponible',
  },
];
