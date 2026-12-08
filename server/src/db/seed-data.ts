export type HospitalSeed = {
  nombre: string;
  /**
   * Identificador corto usado en los correos de demostración
   * (`rolNum_slug@curita.com`). No es una columna de la base.
   */
  slug: string;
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
    slug: 'castro',
    cuit: '30641237899',
    telefono: '+54 299 449-0100',
    email: 'contacto@hospitalcastrorendon.gob.ar',
    direccion: 'Av. Neuquén 1025',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
  {
    nombre: 'Hospital Bouquet Roldán',
    slug: 'bouquet',
    cuit: '30685412965',
    telefono: '+54 299 442-5555',
    email: 'contacto@hospitalbouquetroldan.gob.ar',
    direccion: 'Av. Olascoaga 1259',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
  {
    nombre: 'Hospital Horacio Heller',
    slug: 'heller',
    cuit: '30703315476',
    telefono: '+54 299 443-2121',
    email: 'contacto@hospitalheller.gob.ar',
    direccion: 'Av. del Trabajador 1050',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
  {
    nombre: 'Policlínico Neuquén',
    slug: 'policlinico',
    cuit: '30659874128',
    telefono: '+54 299 448-9090',
    email: 'info@policliniconeuquen.com.ar',
    direccion: 'Av. Argentina 700',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
  {
    nombre: 'Centro de Salud Almafuerte',
    slug: 'almafuerte',
    cuit: '30674128955',
    telefono: '+54 299 447-3300',
    email: 'contacto@sanatoriocolegiomedico.com.ar',
    direccion: 'Rivadavia 265',
    ciudad: 'Neuquén',
    provincia: 'Neuquén',
  },
] satisfies HospitalSeed[];
