/**
 * Formularios que el asistente puede ayudar a completar.
 *
 * La lista vive en el servidor: el cliente solo envía el `id` del formulario
 * abierto. Los nombres de campos, etiquetas y reglas no se toman del cliente,
 * y las rutas sugeridas salen del mismo catálogo que la navegación.
 */

import { rutasPermitidas, type RutaIA } from './rutas.js';

export type ReglaCampoIA =
  | 'texto'
  | 'email'
  | 'entero'
  | 'fecha'
  | 'fecha-futura'
  | 'opcion'
  | 'documento';

/** Acciones que el asistente puede ejecutar sobre un formulario abierto. */
export type AccionFormularioIA = 'verificar' | 'siguiente' | 'confirmar';

export type CampoFormularioIA = {
  nombre: string;
  etiqueta: string;
  regla: ReglaCampoIA;
  requerido?: boolean;
  maxLength?: number;
  min?: number;
  opciones?: string[];
  descripcion?: string;
  /** Formato determinista que aplica el servidor antes de validar. */
  formato?: 'titulo';
  /** Equivalentes aceptados para una opción declarada (no nuevas opciones). */
  equivalencias?: Record<string, string>;
};

export type FormularioIA = {
  id: string;
  titulo: string;
  /** Ruta del catálogo que abre este formulario. */
  ruta: string;
  /**
   * Permiso que habilita completar el alta. La ruta suele exigir solo `ver`:
   * el formulario declara el permiso de gestión real, que es el que el servidor
   * revalida contra la BD en cada consulta.
   */
  permiso: string;
  campos: CampoFormularioIA[];
  /** Solo acciones que el propio formulario ya sabe ejecutar. */
  acciones?: readonly AccionFormularioIA[];
};

export const FORMULARIOS_IA: readonly FormularioIA[] = [
  {
    id: 'paciente',
    titulo: 'Nuevo paciente',
    ruta: '/dashboard/pacientes',
    permiso: 'pacientes.crear',
    acciones: ['verificar', 'confirmar'],
    campos: [
      {
        nombre: 'numeroDocumento',
        etiqueta: 'Documento',
        regla: 'documento',
        requerido: true,
      },
      {
        nombre: 'nombre',
        etiqueta: 'Nombre',
        regla: 'texto',
        formato: 'titulo',
        requerido: true,
        maxLength: 100,
      },
      {
        nombre: 'apellido',
        etiqueta: 'Apellido',
        regla: 'texto',
        formato: 'titulo',
        requerido: true,
        maxLength: 100,
      },
      {
        nombre: 'fechaNacimiento',
        etiqueta: 'Fecha de nacimiento',
        regla: 'fecha',
        descripcion:
          'Se acepta AAAA-MM-DD, DD-MM-AAAA o fecha en palabras (quince de diciembre de 2000).',
      },
      {
        nombre: 'sexo',
        etiqueta: 'Sexo',
        regla: 'opcion',
        requerido: true,
        opciones: ['Masculino', 'Femenino', 'Otro'],
        equivalencias: {
          hombre: 'Masculino',
          varon: 'Masculino',
          masculino: 'Masculino',
          mujer: 'Femenino',
          femenina: 'Femenino',
          femenino: 'Femenino',
          otro: 'Otro',
          otros: 'Otro',
          'no binario': 'Otro',
        },
      },
      {
        nombre: 'telefono',
        etiqueta: 'Teléfono',
        regla: 'texto',
        maxLength: 20,
      },
      {
        nombre: 'email',
        etiqueta: 'Correo electrónico',
        regla: 'email',
        maxLength: 255,
      },
      {
        nombre: 'domicilio',
        etiqueta: 'Domicilio',
        regla: 'texto',
        maxLength: 255,
      },
      {
        nombre: 'obraSocial',
        etiqueta: 'Obra social',
        regla: 'texto',
        maxLength: 100,
      },
    ],
  },
  {
    id: 'profesional',
    titulo: 'Nuevo profesional',
    ruta: '/dashboard/profesionales',
    permiso: 'profesionales.gestionar',
    acciones: ['verificar', 'confirmar'],
    campos: [
      {
        nombre: 'numeroDocumento',
        etiqueta: 'Documento',
        regla: 'documento',
        requerido: true,
      },
      {
        nombre: 'nombre',
        etiqueta: 'Nombre',
        regla: 'texto',
        formato: 'titulo',
        maxLength: 100,
      },
      {
        nombre: 'apellido',
        etiqueta: 'Apellido',
        regla: 'texto',
        formato: 'titulo',
        maxLength: 100,
      },
      {
        nombre: 'fechaNacimiento',
        etiqueta: 'Fecha de nacimiento',
        regla: 'fecha',
      },
      {
        nombre: 'sexo',
        etiqueta: 'Sexo',
        regla: 'opcion',
        opciones: ['Masculino', 'Femenino', 'Otro'],
        equivalencias: {
          hombre: 'Masculino',
          varon: 'Masculino',
          masculino: 'Masculino',
          mujer: 'Femenino',
          femenina: 'Femenino',
          femenino: 'Femenino',
          otro: 'Otro',
          otros: 'Otro',
          'no binario': 'Otro',
        },
      },
      {
        nombre: 'telefono',
        etiqueta: 'Teléfono',
        regla: 'texto',
        maxLength: 20,
      },
      {
        nombre: 'email',
        etiqueta: 'Correo electrónico',
        regla: 'email',
        maxLength: 255,
      },
      {
        nombre: 'domicilio',
        etiqueta: 'Domicilio',
        regla: 'texto',
        maxLength: 255,
      },
      {
        nombre: 'subtipo',
        etiqueta: 'Tipo de profesional',
        regla: 'opcion',
        requerido: true,
        opciones: ['medico', 'enfermero', 'farmaceuta'],
        equivalencias: {
          médico: 'medico',
          medica: 'medico',
          enfermera: 'enfermero',
          farmacéutico: 'farmaceuta',
          farmaceutica: 'farmaceuta',
        },
      },
      {
        nombre: 'numeroMatricula',
        etiqueta: 'Número de matrícula',
        regla: 'texto',
        requerido: true,
        maxLength: 50,
      },
    ],
  },
  {
    id: 'farmaco',
    titulo: 'Nuevo fármaco',
    ruta: '/dashboard/farmacia',
    permiso: 'farmacos.gestionar',
    acciones: ['confirmar'],
    campos: [
      {
        nombre: 'nombreComercial',
        etiqueta: 'Nombre comercial',
        regla: 'texto',
        requerido: true,
        maxLength: 500,
      },
      {
        nombre: 'gtin',
        etiqueta: 'GTIN (14 dígitos)',
        regla: 'texto',
        requerido: true,
        maxLength: 14,
      },
      {
        nombre: 'presentacion',
        etiqueta: 'Presentación',
        regla: 'texto',
        maxLength: 100,
      },
      {
        nombre: 'descripcion',
        etiqueta: 'Descripción',
        regla: 'texto',
        maxLength: 500,
      },
      {
        nombre: 'laboratorio',
        etiqueta: 'Laboratorio',
        regla: 'texto',
        maxLength: 255,
      },
      {
        nombre: 'cantidad',
        etiqueta: 'Contenido del envase (total)',
        regla: 'entero',
        min: 1,
      },
      { nombre: 'unidad', etiqueta: 'Unidad', regla: 'texto', maxLength: 20 },
    ],
  },
  {
    id: 'lote',
    titulo: 'Recepción de lote',
    ruta: '/dashboard/farmacia',
    permiso: 'lotes.recibir',
    acciones: ['confirmar'],
    campos: [
      {
        nombre: 'codigoLote',
        etiqueta: 'Código de lote',
        regla: 'texto',
        requerido: true,
        maxLength: 64,
      },
      { nombre: 'cantidad', etiqueta: 'Cantidad', regla: 'entero', min: 0 },
      {
        nombre: 'fechaFabricacion',
        etiqueta: 'Fecha de fabricación',
        regla: 'fecha',
      },
      {
        nombre: 'fechaVencimiento',
        etiqueta: 'Fecha de vencimiento',
        regla: 'fecha',
      },
    ],
  },
  {
    id: 'receta',
    titulo: 'Emitir receta',
    ruta: '/dashboard/recetas/emitir',
    permiso: 'recetas.emitir',
    acciones: ['confirmar'],
    campos: [
      {
        nombre: 'unidades',
        etiqueta: 'Cantidad de unidades',
        regla: 'entero',
        min: 1,
      },
      {
        nombre: 'dosis',
        etiqueta: 'Posología',
        regla: 'texto',
        maxLength: 100,
      },
      {
        nombre: 'descripcion',
        etiqueta: 'Instrucciones adicionales',
        regla: 'texto',
        maxLength: 500,
      },
      {
        nombre: 'fechaVencimiento',
        etiqueta: 'Fecha de vencimiento',
        regla: 'fecha-futura',
      },
    ],
  },
];

export type CampoPropuestoIA = { nombre: string; valor: string };

export type NormalizacionCampoIA = {
  nombre: string;
  etiqueta: string;
  original: string;
  valor: string;
};

export type CamposNormalizadosIA = {
  campos: CampoPropuestoIA[];
  normalizaciones: NormalizacionCampoIA[];
};

function normalizarComparacion(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Capitaliza nombres propios sin tocar el resto de los textos. */
function capitalizarTitulo(texto: string): string {
  return texto
    .toLocaleLowerCase('es')
    .replace(
      /(^|[\s'’-])([a-záéíóúüñ])/g,
      (_coincidencia, separador: string, letra: string) =>
        `${separador}${letra.toLocaleUpperCase('es')}`,
    );
}

function distanciaLevenshtein(a: string, b: string): number {
  const fila = Array.from({ length: b.length + 1 }, (_, indice) => indice);
  for (let i = 1; i <= a.length; i += 1) {
    let anterior = fila[0] ?? 0;
    fila[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const actual = fila[j] ?? 0;
      fila[j] = Math.min(
        (fila[j] ?? 0) + 1,
        (fila[j - 1] ?? 0) + 1,
        anterior + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      anterior = actual;
    }
  }
  return fila[b.length] ?? Math.max(a.length, b.length);
}

function similitud(a: string, b: string): number {
  const maximo = Math.max(a.length, b.length);
  if (maximo === 0) return 1;
  return 1 - distanciaLevenshtein(a, b) / maximo;
}

/**
 * Solo devuelve otra opción si hay una equivalencia declarada o una
 * coincidencia suficientemente clara y única. Ante ambigüedad conserva el
 * valor original para que el formulario pida elegir, sin adivinar.
 */
function normalizarOpcion(campo: CampoFormularioIA, valor: string): string {
  const opciones = campo.opciones ?? [];
  const buscado = normalizarComparacion(valor);
  const exacta = opciones.find(
    (opcion) => normalizarComparacion(opcion) === buscado,
  );
  if (exacta) return exacta;

  for (const [alias, opcion] of Object.entries(campo.equivalencias ?? {})) {
    if (normalizarComparacion(alias) === buscado && opciones.includes(opcion)) {
      return opcion;
    }
  }

  const candidatos = opciones
    .map((opcion) => ({
      opcion,
      similitud: similitud(normalizarComparacion(opcion), buscado),
    }))
    .sort((a, b) => b.similitud - a.similitud);
  const [mejor, segundo] = candidatos;
  if (
    mejor &&
    mejor.similitud >= 0.8 &&
    (!segundo || mejor.similitud - segundo.similitud >= 0.1)
  ) {
    return mejor.opcion;
  }
  return valor;
}

/**
 * Normaliza los valores propuestos con reglas declaradas en el catálogo y
 * reporta cada cambio para que el usuario lo vea antes de confirmar.
 */
export function normalizarCamposPropuestos(
  propuestos: readonly CampoPropuestoIA[],
  formulario: FormularioIA,
): CamposNormalizadosIA {
  const campos = new Map(
    formulario.campos.map((campo) => [campo.nombre, campo]),
  );
  const vistos = new Set<string>();
  const resultado: CampoPropuestoIA[] = [];
  const normalizaciones: NormalizacionCampoIA[] = [];

  for (const propuesto of propuestos) {
    if (vistos.has(propuesto.nombre)) continue;
    const campo = campos.get(propuesto.nombre);
    if (!campo) continue;
    const original = propuesto.valor.trim().slice(0, 500);
    if (original.length === 0) continue;

    let valor = original;
    if (campo.regla === 'opcion') {
      valor = normalizarOpcion(campo, original);
    } else if (campo.regla === 'texto' && campo.formato === 'titulo') {
      valor = capitalizarTitulo(original);
    } else if (campo.regla === 'email') {
      valor = original.toLowerCase();
    }

    if (valor !== original) {
      normalizaciones.push({
        nombre: campo.nombre,
        etiqueta: campo.etiqueta,
        original,
        valor,
      });
    }
    vistos.add(campo.nombre);
    resultado.push({ nombre: campo.nombre, valor });
    if (resultado.length === 12) break;
  }

  return { campos: resultado, normalizaciones };
}

/**
 * Un formulario se ofrece solo si el actor puede abrir su vista **y** tiene el
 * permiso de gestión que declara. La vista suele exigir solo `ver`: sin este
 * segundo filtro, un rol como FARMACEUTA vería «Nuevo paciente» pese a no poder
 * darlo de alta.
 */
function permitida(
  formulario: FormularioIA,
  permisos: string[],
  rutas: RutaIA[],
): boolean {
  return (
    permisos.includes(formulario.permiso) &&
    rutas.some((ruta) => ruta.id === formulario.ruta)
  );
}

/** Formularios que el actor puede abrir y completar con su rol activo. */
export function formulariosPermitidos(
  permisos: string[],
  rol: string | null,
): FormularioIA[] {
  const rutas = rutasPermitidas(permisos, rol);
  return FORMULARIOS_IA.filter((formulario) =>
    permitida(formulario, permisos, rutas),
  );
}

export function formularioPermitido(
  id: string | undefined,
  permisos: string[],
  rol: string | null,
): FormularioIA | null {
  if (!id) return null;
  const formulario = FORMULARIOS_IA.find((item) => item.id === id);
  if (!formulario) return null;
  return permitida(formulario, permisos, rutasPermitidas(permisos, rol))
    ? formulario
    : null;
}

/** Solo campos declarados, una vez y con valores acotados y normalizados. */
export function validarCamposPropuestos(
  propuestos: readonly CampoPropuestoIA[],
  formulario: FormularioIA,
): CampoPropuestoIA[] {
  return normalizarCamposPropuestos(propuestos, formulario).campos;
}

/** Nombres de campos faltantes: nunca se inventan etiquetas fuera del catálogo. */
export function validarCamposFaltantes(
  propuestos: readonly string[],
  formulario: FormularioIA,
): string[] {
  const nombres = new Set(formulario.campos.map((campo) => campo.nombre));
  const vistos = new Set<string>();
  const resultado: string[] = [];

  for (const nombre of propuestos) {
    if (!nombres.has(nombre) || vistos.has(nombre)) continue;
    vistos.add(nombre);
    resultado.push(nombre);
    if (resultado.length === 12) break;
  }
  return resultado;
}

export function etiquetasCampos(
  nombres: readonly string[],
  formulario: FormularioIA,
): string[] {
  return nombres.map(
    (nombre) =>
      formulario.campos.find((campo) => campo.nombre === nombre)?.etiqueta ??
      nombre,
  );
}
