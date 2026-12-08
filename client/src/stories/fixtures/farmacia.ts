import type {
  ExcipienteListado,
  FarmacoDetalle,
  FarmacoListado,
  PrincipioActivoListado,
} from '@/types/farmaco';
import type { Lote } from '@/types/lote';

/** Fixtures compartidos por las stories de `/dashboard/farmacia`. */

export const FARMACOS_MOCK: FarmacoListado[] = [
  {
    id: 'fa-1',
    nombreComercial: 'Amoxicilina 500 mg',
    gtin: '77900000000003',
    descripcion: 'Antibiótico betalactámico de amplio espectro.',
    presentacion: 'cápsulas',
    cantidad: 20,
    unidad: 'cápsulas',
    laboratorio: 'Roemmers',
    fechaAlta: '2026-01-10T12:00:00.000Z',
  },
  {
    id: 'fa-2',
    nombreComercial: 'Ibuprofeno 400 mg',
    gtin: '77900000000002',
    descripcion: null,
    presentacion: 'comprimidos',
    cantidad: 20,
    unidad: 'comprimidos',
    laboratorio: 'Bago',
    fechaAlta: '2026-01-10T12:00:00.000Z',
  },
  {
    id: 'fa-3',
    nombreComercial: 'Paracetamol 500 mg',
    gtin: '77900000000001',
    descripcion: 'Analgésico y antipirético.',
    presentacion: 'comprimidos',
    cantidad: 30,
    unidad: 'comprimidos',
    laboratorio: 'Bayer',
    fechaAlta: '2026-01-10T12:00:00.000Z',
  },
];

export const DETALLE_MOCK: FarmacoDetalle = {
  ...FARMACOS_MOCK[0],
  principiosActivos: [
    { id: 'pa-1', nombre: 'Amoxicilina', cantidad: 500, unidad: 'mg' },
  ],
  excipientes: [
    {
      id: 'ex-1',
      nombre: 'Estearato de magnesio',
      cantidad: 5,
      unidad: 'mg',
      funcion: 'lubricante',
    },
    {
      id: 'ex-2',
      nombre: 'Almidón de maíz',
      cantidad: 40,
      unidad: 'mg',
      funcion: 'vehículo',
    },
  ],
  contraindicadoEn: [{ idCondicion: 'co-1', nombre: 'Alergia a penicilina' }],
  contraindicadoCon: [
    { idFarmaco: 'fa-2', nombreComercial: 'Ibuprofeno 400 mg' },
  ],
};

export const PRINCIPIOS_ACTIVOS_MOCK: PrincipioActivoListado[] = [
  { id: 'pa-1', nombre: 'Amoxicilina' },
  { id: 'pa-2', nombre: 'Ibuprofeno' },
  { id: 'pa-3', nombre: 'Paracetamol' },
  { id: 'pa-4', nombre: 'Salbutamol' },
];

export const EXCIPIENTES_MOCK: ExcipienteListado[] = [
  { id: 'ex-1', nombre: 'Estearato de magnesio' },
  { id: 'ex-2', nombre: 'Almidón de maíz' },
  { id: 'ex-3', nombre: 'Lactosa' },
];

export const LOTES_MOCK: Lote[] = [
  {
    id: 'lo-1',
    codigoLote: 'AMOX-2026-001',
    idHospital: 'ho-1',
    idFarmaco: 'fa-1',
    farmacoNombre: 'Amoxicilina 500 mg',
    fechaFabricacion: '2026-03-01T00:00:00.000Z',
    fechaVencimiento: '2027-03-01T00:00:00.000Z',
    cantidad: 120,
    cantidadDisponible: 90,
    estado: 'disponible',
  },
  {
    id: 'lo-2',
    codigoLote: 'IBU-2026-001',
    idHospital: 'ho-1',
    idFarmaco: 'fa-2',
    farmacoNombre: 'Ibuprofeno 400 mg',
    fechaFabricacion: '2026-02-10T00:00:00.000Z',
    fechaVencimiento: '2026-10-10T00:00:00.000Z',
    cantidad: 60,
    cantidadDisponible: 0,
    estado: 'consumido',
  },
  {
    id: 'lo-3',
    codigoLote: 'PARA-2025-001',
    idHospital: 'ho-1',
    idFarmaco: 'fa-3',
    farmacoNombre: 'Paracetamol 500 mg',
    fechaFabricacion: '2025-11-20T00:00:00.000Z',
    fechaVencimiento: '2026-06-30T00:00:00.000Z',
    cantidad: 30,
    cantidadDisponible: 30,
    estado: 'vencido',
  },
  {
    id: 'lo-4',
    codigoLote: 'AMOX-2025-002',
    idHospital: 'ho-1',
    idFarmaco: 'fa-1',
    farmacoNombre: 'Amoxicilina 500 mg',
    fechaFabricacion: null,
    fechaVencimiento: null,
    cantidad: 40,
    cantidadDisponible: 40,
    estado: 'defectuoso',
  },
];
