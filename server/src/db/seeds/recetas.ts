/**
 * Recetas de ejemplo del medico demo al paciente con DNI conocido.
 *
 * Como `receta` y `retiro` tienen `uuid` random y ninguna clave natural, cada
 * fila declara su `id` fijo: el seed se apoya en la PK (`onConflictDoNothing`)
 * para no duplicar en la segunda corrida.
 *
 * Las recetas cubren los tres casos que el flujo de dispensacion necesita:
 * una `disponible` con todas sus unidades pendientes, una `disponible` con un
 * retiro parcial y una `vencida`. El retiro parcial referencia un lote de
 * `LOTES_SEED` del mismo hospital y farmaco.
 */

export type EstadoRecetaSeed = 'disponible' | 'vencida';

export type RetiroSeed = {
  id: string;
  /** `id` de un lote de `LOTES_SEED`. */
  idLote: string;
  cantidad: number;
  /** Fecha ISO (`YYYY-MM-DD`). */
  fechaRetiro: string;
  observacion: string | null;
};

export type RecetaSeed = {
  id: string;
  /** Nombre exacto del hospital en `hospital.nombre`. */
  hospital: string;
  /** DNI del paciente en `PACIENTES_SEED`. */
  pacienteDocumento: number;
  /** Email del medico que firma la receta (un usuario de `USUARIOS_SEED`). */
  medicoEmail: string;
  /** Nombre comercial del farmaco en `farmaco.nombre_comercial`. */
  farmaco: string;
  unidades: number | null;
  dosis: string | null;
  descripcion: string | null;
  /** Fecha ISO (`YYYY-MM-DD`) o `null`. */
  fechaVencimiento: string | null;
  estado: EstadoRecetaSeed;
  retiros: RetiroSeed[];
};

export const RECETAS_SEED: RecetaSeed[] = [
  {
    // Disponible con todas las unidades pendientes: el caso feliz de la dispensación.
    id: '30000000-0000-4000-8000-000000000001',
    hospital: 'Hospital Provincial Neuquén Dr. Eduardo Castro Rendón',
    pacienteDocumento: 28000001,
    medicoEmail: 'medico1_castro@curita.com',
    farmaco: 'Paracetamol 500 mg',
    unidades: 30,
    dosis: '1 comprimido cada 8 h',
    descripcion: 'Dolor leve',
    fechaVencimiento: '2027-06-30',
    estado: 'disponible',
    retiros: [],
  },
  {
    // Con un retiro parcial: quedan 12 de 20 unidades pendientes y el lote de
    // Ibuprofeno del hospital 0 baja de 50 a 42.
    id: '30000000-0000-4000-8000-000000000002',
    hospital: 'Hospital Provincial Neuquén Dr. Eduardo Castro Rendón',
    pacienteDocumento: 28000001,
    medicoEmail: 'medico1_castro@curita.com',
    farmaco: 'Ibuprofeno 400 mg',
    unidades: 20,
    dosis: '1 comprimido cada 12 h',
    descripcion: 'Antiinflamatorio',
    fechaVencimiento: '2027-02-28',
    estado: 'disponible',
    retiros: [
      {
        id: '40000000-0000-4000-8000-000000000001',
        idLote: '10000000-0000-4000-8000-000000000002',
        cantidad: 8,
        fechaRetiro: '2026-09-15',
        observacion: 'Retiro parcial',
      },
    ],
  },
  {
    // Vencida: fecha pasada y estado terminal. La dispensación la rechaza con 409.
    id: '30000000-0000-4000-8000-000000000003',
    hospital: 'Hospital Provincial Neuquén Dr. Eduardo Castro Rendón',
    pacienteDocumento: 28000001,
    medicoEmail: 'medico1_castro@curita.com',
    farmaco: 'Amoxicilina 500 mg',
    unidades: 10,
    dosis: '1 capsula cada 8 h',
    descripcion: 'Antibiotico',
    fechaVencimiento: '2025-03-01',
    estado: 'vencida',
    retiros: [],
  },
  {
    // Disponible en otro hospital: permite demostrar la dispensación del
    // SUPER_ADMIN global eligiendo un hospital que no es el de los seeds del
    // medico demo.
    // El lote de Losartan del hospital 1 esta en `LOTES_SEED`.
    id: '30000000-0000-4000-8000-000000000004',
    hospital: 'Hospital Bouquet Roldán',
    pacienteDocumento: 28000001,
    medicoEmail: 'medico1_castro@curita.com',
    farmaco: 'Losartan 50 mg',
    unidades: 30,
    dosis: '1 comprimido cada 24 h',
    descripcion: 'Hipertension arterial',
    fechaVencimiento: '2027-04-30',
    estado: 'disponible',
    retiros: [],
  },
];
