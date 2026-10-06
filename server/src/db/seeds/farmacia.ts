/**
 * Catalogo de farmacia: principios activos, excipientes, farmacos y las tablas
 * puente que los relacionan.
 *
 * Los nombres comerciales y las concentraciones son de ejemplo, no un vademecum.
 * Sirven para que la pantalla de farmacia tenga datos con los que trabajar.
 */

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
] satisfies FarmacoSeed[];
