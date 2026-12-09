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
  /** GTIN inventado de 14 dígitos, único por fármaco. */
  gtin: string;
  presentacion: string;
  /**
   * Contenido **total del envase**, no la dosis por unidad: unidades de la caja
   * por la dosis de cada una (20 comprimidos de 500 mg = 10000 mg; un jarabe de
   * 120 ml con 120 mg/5 ml = 24 tomas de 120 mg = 2880 mg).
   */
  cantidad: number;
  /** Unidad del total anterior (`mg` o `mcg`). */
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
  {
    codigoAtc: 'C09AA02',
    nombreGenerico: 'Enalapril',
    nombreQuimico: 'Inhibidor de la enzima convertidora de angiotensina',
  },
  {
    codigoAtc: 'C08CA01',
    nombreGenerico: 'Amlodipino',
    nombreQuimico: 'Antagonista de calcio dihidropiridinico',
  },
  {
    codigoAtc: 'H03AA01',
    nombreGenerico: 'Levotiroxina',
    nombreQuimico: 'Tiroxina sodica',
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

/** GTIN de demo: rango propio, sin verificador real (ver plan 027). */
function gtin(indice: number): string {
  return String(77900000000000 + indice);
}

/**
 * `cantidad` es el total del envase, no la dosis por comprimido/ml. El nombre
 * comercial conserva la concentración ("Paracetamol 500 mg", "Salbutamol
 * 2 mg/5 ml"); el contenido multiplica esa dosis por lo que trae la caja o el
 * frasco. Así el catálogo responde "cuánto medicamento hay en el envase":
 *
 * - Paracetamol 500 mg: caja de 2 blísteres de 10 → 20 × 500 = 10000 mg.
 * - Paracetamol 120 mg/5 ml: frasco de 120 ml → 24 tomas × 120 = 2880 mg.
 * - Salbutamol 100 mcg: inhalador de 200 dosis → 200 × 100 = 20000 mcg.
 */
export const FARMACOS_SEED = [
  {
    nombreComercial: 'Paracetamol 500 mg',
    gtin: gtin(1),
    presentacion: 'Comprimidos',
    cantidad: 10000,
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
    nombreComercial: 'Ibuprofeno 400 mg',
    gtin: gtin(2),
    presentacion: 'Comprimidos',
    cantidad: 8000,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Ibuprofeno',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Asma'],
    contraindicadoCon: ['Enalapril 10 mg', 'Losartan 50 mg'],
  },
  {
    nombreComercial: 'Amoxicilina 500 mg',
    gtin: gtin(3),
    presentacion: 'Capsulas',
    cantidad: 10500,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Trimetoprima 160 mg',
    gtin: gtin(4),
    presentacion: 'Comprimidos',
    cantidad: 3200,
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
    gtin: gtin(5),
    presentacion: 'Comprimidos',
    cantidad: 10000,
    unidad: 'mg',
    laboratorio: 'Lab C',
    principioActivo: 'Dipirona',
    excipientes: [
      ['Celulosa microcristalina', 'Excipiente'],
      ['Povidona', 'Aglutinante'],
    ],
    contraindicadoEn: ['Hipotension arterial'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Losartan 50 mg',
    gtin: gtin(6),
    presentacion: 'Comprimidos',
    cantidad: 1500,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Losartan',
    excipientes: [
      ['Lactosa', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: ['Embarazo'],
    contraindicadoCon: ['Ibuprofeno 400 mg'],
  },
  {
    nombreComercial: 'Omeprazol 20 mg',
    gtin: gtin(7),
    presentacion: 'Capsulas',
    cantidad: 600,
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
    gtin: gtin(8),
    presentacion: 'Comprimidos',
    cantidad: 25500,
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
    gtin: gtin(9),
    presentacion: 'Aerosol para inhalacion',
    cantidad: 20000,
    unidad: 'mcg',
    laboratorio: 'Lab E',
    principioActivo: 'Salbutamol',
    excipientes: [],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Acido acetilsalicilico 100 mg',
    gtin: gtin(10),
    presentacion: 'Comprimidos',
    cantidad: 2800,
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
    gtin: gtin(11),
    presentacion: 'Comprimidos',
    cantidad: 12250,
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
    gtin: gtin(12),
    presentacion: 'Comprimidos',
    cantidad: 20000,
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
    gtin: gtin(13),
    presentacion: 'Jarabe',
    cantidad: 2880,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Paracetamol',
    excipientes: [['Hipromelosa', 'Saborizante']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Ibuprofeno 600 mg',
    gtin: gtin(14),
    presentacion: 'Comprimidos',
    cantidad: 12000,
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
    gtin: gtin(15),
    presentacion: 'Suspension',
    cantidad: 2400,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Ibuprofeno',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Asma'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Amoxicilina 250 mg/5 ml',
    gtin: gtin(16),
    presentacion: 'Suspension',
    cantidad: 5000,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Amoxicilina 1 g',
    gtin: gtin(17),
    presentacion: 'Comprimidos',
    cantidad: 14000,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina',
    excipientes: [['Celulosa microcristalina', 'Excipiente']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: ['Amoxicilina + Acido clavulanico 875/125 mg'],
  },
  {
    nombreComercial: 'Trimetoprima 80 mg',
    gtin: gtin(18),
    presentacion: 'Comprimidos',
    cantidad: 1600,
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
    gtin: gtin(19),
    presentacion: 'Comprimidos',
    cantidad: 4000,
    unidad: 'mg',
    laboratorio: 'Lab C',
    principioActivo: 'Trimetoprima',
    excipientes: [['Almidon de maiz', 'Excipiente']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Dipirona 1 g',
    gtin: gtin(20),
    presentacion: 'Comprimidos',
    cantidad: 20000,
    unidad: 'mg',
    laboratorio: 'Lab C',
    principioActivo: 'Dipirona',
    excipientes: [
      ['Celulosa microcristalina', 'Excipiente'],
      ['Povidona', 'Aglutinante'],
    ],
    contraindicadoEn: ['Hipotension arterial'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Losartan 100 mg',
    gtin: gtin(21),
    presentacion: 'Comprimidos',
    cantidad: 3000,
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
    gtin: gtin(22),
    presentacion: 'Comprimidos',
    cantidad: 750,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Losartan',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: ['Embarazo'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Omeprazol 40 mg',
    gtin: gtin(23),
    presentacion: 'Capsulas',
    cantidad: 1120,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Omeprazol',
    excipientes: [['Croscarmelosa sodica', 'Disgregante']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Omeprazol 10 mg',
    gtin: gtin(24),
    presentacion: 'Capsulas',
    cantidad: 280,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Omeprazol',
    excipientes: [['Povidona', 'Aglutinante']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Metformina 500 mg',
    gtin: gtin(25),
    presentacion: 'Comprimidos',
    cantidad: 15000,
    unidad: 'mg',
    laboratorio: 'Lab D',
    principioActivo: 'Metformina',
    excipientes: [['Celulosa microcristalina', 'Excipiente']],
    contraindicadoEn: ['Insuficiencia renal'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Metformina 1000 mg',
    gtin: gtin(26),
    presentacion: 'Comprimidos',
    cantidad: 30000,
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
    gtin: gtin(27),
    presentacion: 'Aerosol para inhalacion',
    cantidad: 40000,
    unidad: 'mcg',
    laboratorio: 'Lab E',
    principioActivo: 'Salbutamol',
    excipientes: [],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Salbutamol 2 mg/5 ml',
    gtin: gtin(28),
    presentacion: 'Jarabe',
    cantidad: 48,
    unidad: 'mg',
    laboratorio: 'Lab E',
    principioActivo: 'Salbutamol',
    excipientes: [['Hipromelosa', 'Saborizante']],
    contraindicadoEn: [],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Acido acetilsalicilico 500 mg',
    gtin: gtin(29),
    presentacion: 'Comprimidos',
    cantidad: 10000,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Acido acetilsalicilico',
    excipientes: [['Almidon de maiz', 'Excipiente']],
    contraindicadoEn: ['Ulcera peptica', 'Hemorragia gastrointestinal'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Amoxicilina + Acido clavulanico 500/125 mg',
    gtin: gtin(30),
    presentacion: 'Comprimidos',
    cantidad: 10500,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina + Acido clavulanico',
    excipientes: [['Celulosa microcristalina', 'Excipiente']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Amoxicilina + Acido clavulanico 600 mg',
    gtin: gtin(31),
    presentacion: 'Suspension',
    cantidad: 12000,
    unidad: 'mg',
    laboratorio: 'Lab A',
    principioActivo: 'Amoxicilina + Acido clavulanico',
    excipientes: [['Hipromelosa', 'Saborizante']],
    contraindicadoEn: ['Alergia a penicilina'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Enalapril 10 mg',
    gtin: gtin(32),
    presentacion: 'Comprimidos',
    cantidad: 300,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Enalapril',
    excipientes: [
      ['Lactosa', 'Excipiente'],
      ['Estearato de magnesio', 'Lubificante'],
    ],
    contraindicadoEn: ['Embarazo'],
    contraindicadoCon: ['Losartan 50 mg'],
  },
  {
    nombreComercial: 'Amlodipino 5 mg',
    gtin: gtin(33),
    presentacion: 'Comprimidos',
    cantidad: 150,
    unidad: 'mg',
    laboratorio: 'Lab B',
    principioActivo: 'Amlodipino',
    excipientes: [['Celulosa microcristalina', 'Excipiente']],
    contraindicadoEn: ['Hipotension arterial'],
    contraindicadoCon: [],
  },
  {
    nombreComercial: 'Levotiroxina 100 mcg',
    gtin: gtin(34),
    presentacion: 'Comprimidos',
    cantidad: 5000,
    unidad: 'mcg',
    laboratorio: 'Lab C',
    principioActivo: 'Levotiroxina',
    excipientes: [['Lactosa', 'Excipiente']],
    contraindicadoEn: [],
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
  /** Código externo del lote, único por hospital. */
  codigoLote: string;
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
    codigoLote: 'PARA-2026-001',
    hospital: H0,
    farmaco: 'Paracetamol 500 mg',
    fechaFabricacion: '2026-01-15',
    fechaVencimiento: '2027-01-15',
    cantidad: 200,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    codigoLote: 'IBU-2026-001',
    hospital: H0,
    farmaco: 'Ibuprofeno 400 mg',
    fechaFabricacion: '2026-02-01',
    fechaVencimiento: '2027-02-01',
    cantidad: 50,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    codigoLote: 'AMOX-2024-001',
    hospital: H0,
    farmaco: 'Amoxicilina 500 mg',
    fechaFabricacion: '2024-09-01',
    fechaVencimiento: '2025-09-01',
    cantidad: 30,
    estado: 'vencido',
  },
  {
    id: '10000000-0000-4000-8000-000000000004',
    codigoLote: 'OME-2025-001',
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
    codigoLote: 'LOS-2026-001',
    hospital: H1,
    farmaco: 'Losartan 50 mg',
    fechaFabricacion: '2026-03-01',
    fechaVencimiento: '2027-04-01',
    cantidad: 40,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000006',
    codigoLote: 'DIPI-2024-001',
    hospital: H1,
    farmaco: 'Dipirona 500 mg',
    fechaFabricacion: '2024-08-01',
    fechaVencimiento: '2025-08-01',
    cantidad: 25,
    estado: 'vencido',
  },
  {
    id: '10000000-0000-4000-8000-000000000007',
    codigoLote: 'MET-2026-001',
    hospital: H2,
    farmaco: 'Metformina 850 mg',
    fechaFabricacion: '2026-04-01',
    fechaVencimiento: '2027-09-01',
    cantidad: 80,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000008',
    codigoLote: 'SALB-2026-001',
    hospital: H2,
    farmaco: 'Salbutamol 100 mcg',
    fechaFabricacion: '2026-01-01',
    fechaVencimiento: '2027-03-01',
    cantidad: 15,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000009',
    codigoLote: 'TRI-2026-001',
    hospital: H3,
    farmaco: 'Trimetoprima 160 mg',
    fechaFabricacion: '2026-05-01',
    fechaVencimiento: '2027-07-01',
    cantidad: 20,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000010',
    codigoLote: 'AAS-2024-001',
    hospital: H3,
    farmaco: 'Acido acetilsalicilico 100 mg',
    fechaFabricacion: '2024-11-01',
    fechaVencimiento: '2025-11-01',
    cantidad: 35,
    estado: 'vencido',
  },
  {
    id: '10000000-0000-4000-8000-000000000011',
    codigoLote: 'AMOX-CLAV-2026-001',
    hospital: H4,
    farmaco: 'Amoxicilina + Acido clavulanico 875/125 mg',
    fechaFabricacion: '2026-02-15',
    fechaVencimiento: '2027-05-01',
    cantidad: 10,
    estado: 'disponible',
  },
  // Nuevos fármacos esenciales. El último no tiene fecha de fabricación:
  // cubre el caso de un remito/DataMatrix que solo trae el vencimiento.
  {
    id: '10000000-0000-4000-8000-000000000012',
    codigoLote: 'ENA-2026-001',
    hospital: H0,
    farmaco: 'Enalapril 10 mg',
    fechaFabricacion: '2026-06-01',
    fechaVencimiento: '2028-06-01',
    cantidad: 45,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000013',
    codigoLote: 'AML-2026-001',
    hospital: H1,
    farmaco: 'Amlodipino 5 mg',
    fechaFabricacion: '2026-07-01',
    fechaVencimiento: '2028-07-01',
    cantidad: 30,
    estado: 'disponible',
  },
  {
    id: '10000000-0000-4000-8000-000000000014',
    codigoLote: 'LEVO-2026-001',
    hospital: H2,
    farmaco: 'Levotiroxina 100 mcg',
    fechaFabricacion: null,
    fechaVencimiento: '2028-08-01',
    cantidad: 60,
    estado: 'disponible',
  },
];
