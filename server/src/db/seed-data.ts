export type HospitalSeed = {
  nombre: string;
  cuit: string;
  telefono: string;
  email: string;
  direccion: string;
  ciudad: string;
  provincia: string;
};

export const HOSPITALES_SEED = [
  {
    nombre: 'Hospital Provincial Neuquén Dr. Eduardo Castro Rendón',
    cuit: '30-64123789-4',
    telefono: '+54 299 449-0100',
    email: 'contacto@hospitalcastrorendon.gob.ar',
    direccion: 'Av. Neuquén 1025',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
  {
    nombre: 'Hospital Bouquet Roldán',
    cuit: '30-68541296-7',
    telefono: '+54 299 442-5555',
    email: 'contacto@hospitalbouquetroldan.gob.ar',
    direccion: 'Av. Olascoaga 1259',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
  {
    nombre: 'Hospital Horacio Heller',
    cuit: '30-70331547-2',
    telefono: '+54 299 443-2121',
    email: 'contacto@hospitalheller.gob.ar',
    direccion: 'Av. del Trabajador 1050',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
  {
    nombre: 'Policlínico Neuquén',
    cuit: '30-65987412-3',
    telefono: '+54 299 448-9090',
    email: 'info@policliniconeuquen.com.ar',
    direccion: 'Av. Argentina 700',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
  {
    nombre: 'Sanatorio Colegio Médico de Neuquén',
    cuit: '30-67412895-8',
    telefono: '+54 299 447-3300',
    email: 'contacto@sanatoriocolegiomedico.com.ar',
    direccion: 'Rivadavia 265',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
] satisfies HospitalSeed[];
