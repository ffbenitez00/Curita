import type { CampoFormularioIA, ReglaCampoIA } from '@/types/ia';

export type ResultadoValidacion =
  { ok: true; valor: string } | { ok: false; error: string };

/**
 * Validación local de los valores que propone el asistente. Estas reglas son
 * las que el formulario ya aplica antes de guardar: la IA nunca ejecuta la
 * operación de negocio y el usuario confirma siempre en el formulario.
 */

const MESES: Record<string, number> = {
  enero: 1,
  febrero: 2,
  marzo: 3,
  abril: 4,
  mayo: 5,
  junio: 6,
  julio: 7,
  agosto: 8,
  septiembre: 9,
  octubre: 10,
  noviembre: 11,
  diciembre: 12,
};

const NUMEROS: Record<string, number> = {
  uno: 1,
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
  trece: 13,
  catorce: 14,
  quince: 15,
  dieciseis: 16,
  diecisiete: 17,
  dieciocho: 18,
  diecinueve: 19,
  veinte: 20,
  veintiuno: 21,
  veintidos: 22,
  veintitres: 23,
  veinticuatro: 24,
  veinticinco: 25,
  veintiseis: 26,
  veintisiete: 27,
  veintiocho: 28,
  veintinueve: 29,
  treinta: 30,
};

const FORMATO_FECHA =
  'AAAA-MM-DD, DD-MM-AAAA o fecha en palabras (quince de diciembre de 2000)';

function sinAcentos(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function numero(texto: string): number | null {
  const limpio = sinAcentos(texto);
  if (/^\d+$/.test(limpio)) return Number(limpio);
  const palabras = limpio.split(' ');
  if (
    palabras.length === 2 &&
    palabras[0] === 'treinta' &&
    palabras[1] === 'uno'
  ) {
    return 31;
  }
  return palabras.length === 1 ? (NUMEROS[palabras[0] ?? ''] ?? null) : null;
}

function iso(dia: number, mes: number, anio: number): string | null {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    fecha.getUTCFullYear() !== anio ||
    fecha.getUTCMonth() !== mes - 1 ||
    fecha.getUTCDate() !== dia
  ) {
    return null;
  }
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

/**
 * Acepta AAAA-MM-DD, DD-MM-AAAA (también con `/` o `.`) y fechas en español.
 * Ante cualquier ambigüedad se devuelve `null` para no adivinar un dato.
 */
export function normalizarFecha(valor: string): string | null {
  const texto = valor.trim();
  if (!texto) return null;

  const fechaIso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (fechaIso) {
    return iso(Number(fechaIso[3]), Number(fechaIso[2]), Number(fechaIso[1]));
  }

  const numerica = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(texto);
  if (numerica) {
    return iso(Number(numerica[1]), Number(numerica[2]), Number(numerica[3]));
  }

  const verbal = /^([a-z\s]+?)\s+(?:de\s+)?([a-z]+)\s+(?:de\s+)?(\d{4})$/.exec(
    sinAcentos(texto),
  );
  if (verbal) {
    const dia = numero(verbal[1] ?? '');
    const mes = MESES[verbal[2] ?? ''] ?? null;
    const anio = Number(verbal[3]);
    if (dia !== null && mes !== null) return iso(dia, mes, anio);
  }
  return null;
}

function manana(): string {
  const fecha = new Date();
  fecha.setDate(fecha.getDate() + 1);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
}

function fallo(error: string): ResultadoValidacion {
  return { ok: false, error };
}

/** Capitaliza nombres propios igual que el servidor (regla `titulo`). */
function capitalizarTitulo(texto: string): string {
  return texto
    .toLocaleLowerCase('es')
    .replace(
      /(^|[\s'’-])([a-záéíóúüñ])/g,
      (_coincidencia, separador: string, letra: string) =>
        `${separador}${letra.toLocaleUpperCase('es')}`,
    );
}

/** Resuelve una opción por equivalencia declarada o acento, sin adivinar. */
function opcionEquivalente(
  campo: CampoFormularioIA,
  valor: string,
): string | null {
  const opciones = campo.opciones ?? [];
  const buscado = sinAcentos(valor);
  const exacta = opciones.find((opcion) => sinAcentos(opcion) === buscado);
  if (exacta) return exacta;
  for (const [alias, opcion] of Object.entries(campo.equivalencias ?? {})) {
    if (sinAcentos(alias) === buscado && opciones.includes(opcion)) {
      return opcion;
    }
  }
  return null;
}

/**
 * El historial guarda la etiqueta legible que devuelve el servidor; el avatar
 * del campo pendiente puede venir por nombre interno o por etiqueta.
 */
export function campoPorReferencia(
  campos: readonly CampoFormularioIA[],
  referencia: string | null | undefined,
): CampoFormularioIA | undefined {
  if (!referencia) return undefined;
  const normalizar = (texto: string) =>
    texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  const buscado = normalizar(referencia);
  return campos.find(
    (campo) =>
      campo.nombre === referencia || normalizar(campo.etiqueta) === buscado,
  );
}

export function validarValorCampo(
  campo: CampoFormularioIA,
  valorCrudo: string,
): ResultadoValidacion {
  const valor = valorCrudo.trim();

  if (valor.length === 0) {
    return campo.requerido
      ? fallo(`Falta ${campo.etiqueta}.`)
      : { ok: true, valor: '' };
  }
  if (campo.maxLength && valor.length > campo.maxLength) {
    return fallo(`${campo.etiqueta}: máximo ${campo.maxLength} caracteres.`);
  }

  switch (campo.regla) {
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor)
        ? { ok: true, valor: valor.toLowerCase() }
        : fallo(`${campo.etiqueta}: esperaba un correo electrónico válido.`);
    case 'entero': {
      const numeroEntero = Number(valor);
      if (!/^\d+$/.test(valor) || !Number.isInteger(numeroEntero)) {
        return fallo(`${campo.etiqueta}: esperaba un número entero.`);
      }
      if (campo.min !== undefined && numeroEntero < campo.min) {
        return fallo(`${campo.etiqueta}: el valor mínimo es ${campo.min}.`);
      }
      return { ok: true, valor };
    }
    case 'documento':
      return /^\d+$/.test(valor) && Number(valor) > 0
        ? { ok: true, valor }
        : fallo(`${campo.etiqueta}: esperaba un número de documento positivo.`);
    case 'fecha':
    case 'fecha-futura': {
      const fecha = normalizarFecha(valor);
      if (!fecha) {
        return fallo(`${campo.etiqueta}: esperaba una fecha ${FORMATO_FECHA}.`);
      }
      if (campo.regla === 'fecha-futura' && fecha < manana()) {
        return fallo(`${campo.etiqueta}: debe ser a partir de mañana.`);
      }
      return { ok: true, valor: fecha };
    }
    case 'opcion': {
      const equivalente = opcionEquivalente(campo, valor);
      return equivalente
        ? { ok: true, valor: equivalente }
        : fallo(
            `${campo.etiqueta}: esperaba uno de ${campo.opciones?.join(', ') ?? 'los valores permitidos'}.`,
          );
    }
    case 'texto':
      return {
        ok: true,
        valor: campo.formato === 'titulo' ? capitalizarTitulo(valor) : valor,
      };
  }
}

export type ValoresExtraidos = {
  valores: Record<string, string>;
  etiquetas: string[];
};

/** Las reglas más específicas ganan cuando un fragmento sirve para varias. */
const PRIORIDAD_REGLA: Record<ReglaCampoIA, number> = {
  opcion: 6,
  fecha: 5,
  'fecha-futura': 5,
  documento: 4,
  email: 3,
  entero: 2,
  texto: 1,
};

/** Pedidos, no datos: nunca se escriben en el formulario. */
const ES_INSTRUCCION =
  /^(pedime|pedir|completá|completar|ayuda|c[oó]mo|abr[ií]|ir a|confirmar|confirmá|guardar|guardá|cargar|carg[aá]|enviar|verificar|necesito|quiero)\b/i;

const ACCION_MANUAL =
  /^(guardar|guardá|confirmar|confirmá|enviar|enviá|dar de alta|alta|cargar|carg[aá])\b/i;

/** Devuelve `true` cuando el mensaje pide una carga o confirmación manual. */
export function esAccionManual(mensaje: string): boolean {
  return ACCION_MANUAL.test(mensaje.trim());
}

/** Acepta mayúsculas y acentos sin alterar el valor original del mensaje. */
function patronSinAcentos(texto: string): string {
  const escapado = texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const vocales: Record<string, string> = {
    a: 'aáàä',
    e: 'eéèë',
    i: 'iíìï',
    o: 'oóòö',
    u: 'uúùü',
  };
  return escapado.replace(/[aeiou]/gi, (letra) => {
    const variantes = vocales[letra.toLowerCase()] ?? letra;
    return `[${variantes}${variantes.toUpperCase()}]`;
  });
}

function patronEtiquetas(campos: readonly CampoFormularioIA[]): RegExp | null {
  const referencias = [
    ...new Set(campos.flatMap((campo) => [campo.nombre, campo.etiqueta])),
  ]
    .filter((referencia) => referencia.length > 0)
    .sort((a, b) => b.length - a.length)
    .map(patronSinAcentos);
  if (referencias.length === 0) return null;
  return new RegExp(
    `(?:^|[\\n,;])\\s*(${referencias.join('|')})\\s*(?::|=|\\bes\\b)?\\s*([^\\n,;]+)`,
    'gi',
  );
}

/**
 * Extrae valores del mensaje del usuario sin adivinar datos: primero reconoce
 * pares etiquetados («Documento: 123»), luego el valor del campo pendiente y,
 * por último, reparte los fragmentos sueltos entre los campos vacíos según la
 * regla más específica. Los campos ya completos y las órdenes de guardar o
 * cargar nunca se tocan; la confirmación sigue siendo manual.
 */
export function extraerValoresMensaje({
  mensaje,
  campos,
  valoresActuales = {},
  campoPendiente,
}: {
  mensaje: string;
  campos: readonly CampoFormularioIA[];
  valoresActuales?: Record<string, string>;
  campoPendiente?: string | null;
}): ValoresExtraidos {
  const valores: Record<string, string> = {};
  const etiquetas: string[] = [];
  const texto = mensaje.trim();
  const disponibles = campos.filter(
    (campo) => (valoresActuales[campo.nombre] ?? '').trim().length === 0,
  );

  const registrar = (campo: CampoFormularioIA | undefined, valor: string) => {
    if (!campo || !disponibles.includes(campo)) return false;
    if (valores[campo.nombre] !== undefined) return false;
    const resultado = validarValorCampo(campo, valor);
    if (!resultado.ok || resultado.valor.length === 0) return false;
    valores[campo.nombre] = resultado.valor;
    etiquetas.push(campo.etiqueta);
    return true;
  };

  if (esAccionManual(texto)) return { valores, etiquetas };

  // 1. Pares explícitos: la forma más segura, incluso con varios a la vez.
  const fragmentosEtiquetados: string[] = [];
  const patron = patronEtiquetas(campos);
  if (patron) {
    for (const coincidencia of texto.matchAll(patron)) {
      const campo = campoPorReferencia(campos, coincidencia[1]);
      const valor = (coincidencia[2] ?? '').trim();
      if (registrar(campo, valor)) fragmentosEtiquetados.push(valor);
    }
  }

  // 2. Si no hay etiquetas, un mensaje simple responde al campo pendiente.
  if (
    Object.keys(valores).length === 0 &&
    !texto.includes('?') &&
    !ES_INSTRUCCION.test(texto)
  ) {
    registrar(campoPorReferencia(campos, campoPendiente), texto);
  }

  // 3. Valores sueltos: cada fragmento va al campo vacío cuya regla encaja
  // mejor. Un fragmento que no califica en ninguno se descarta, nunca se
  // reinterpreta como otro dato.
  const fragmentos = texto
    .split(/[\n,;]|\s+y\s+/i)
    .map((fragmento) => fragmento.trim())
    .filter(
      (fragmento) =>
        fragmento.length > 0 &&
        !fragmento.includes('?') &&
        !ES_INSTRUCCION.test(fragmento),
    );

  for (const fragmento of fragmentos) {
    if (fragmentosEtiquetados.includes(fragmento)) continue;
    if (Object.values(valores).includes(fragmento)) continue;
    const candidatos = disponibles
      .filter((campo) => valores[campo.nombre] === undefined)
      .map((campo) => ({
        campo,
        resultado: validarValorCampo(campo, fragmento),
      }))
      .filter(({ resultado }) => resultado.ok && resultado.valor.length > 0)
      .sort(
        (a, b) =>
          PRIORIDAD_REGLA[b.campo.regla] - PRIORIDAD_REGLA[a.campo.regla],
      );
    const mejor = candidatos[0];
    if (mejor && registrar(mejor.campo, fragmento)) {
      fragmentosEtiquetados.push(fragmento);
    }
  }

  return { valores, etiquetas };
}
