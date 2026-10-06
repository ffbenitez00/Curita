/**
 * Consultorios por hospital.
 *
 * Se siembran por nombre de hospital y no por id: los ids son
 * `gen_random_uuid()`, asi que hay que resolverlos contra la tabla. Los numeros
 * arrancan en 1 y son consecutivos por hospital, que es lo que espera la PK.
 */

export type ConsultorioSeed = {
  /** Nombre exacto del hospital en la tabla `hospital`. */
  hospital: string;
  numero: number;
};

export const CONSULTORIOS_SEED = [
  {
    hospital: 'Hospital Provincial Neuquén Dr. Eduardo Castro Rendón',
    numero: 1,
  },
  {
    hospital: 'Hospital Provincial Neuquén Dr. Eduardo Castro Rendón',
    numero: 2,
  },
  { hospital: 'Hospital Bouquet Roldán', numero: 1 },
  { hospital: 'Hospital Horacio Heller', numero: 1 },
  { hospital: 'Policlínico Neuquén', numero: 1 },
  { hospital: 'Sanatorio Colegio Médico de Neuquén', numero: 1 },
] satisfies ConsultorioSeed[];
