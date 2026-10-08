/**
 * Utilidades de CUIT (Clave Única de Identificación Tributaria de Argentina).
 *
 * Forma canónica en BD: 11 dígitos sin guiones (`30641237899`). La máscara de
 * presentación es `XX-XXXXXXXX-X` (2 dígitos de tipo, 8 de número, 1 de
 * verificación). El dígito verificador se calcula con el módulo 11 sobre los
 * 10 primeros dígitos (pesos `5 4 3 2 7 6 5 4 3 2`): si el resto es `0` el
 * verificador es `0`, si el resto es `1` el CUIT es inválido, y en cualquier
 * otro caso es `11 - resto`.
 *
 * Capa `lib`: no depende de Express ni de Drizzle.
 */

const PESOS = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/**
 * Dígito verificador (`0..9`) de los 10 primeros dígitos del CUIT, o `-1`
 * cuando el prefijo no tiene 10 dígitos o su resto deja un verificador de 10
 * (CUIT inexistente por la AFIP).
 */
export function verificadorDe(prefijo: string): number {
  if (!/^\d{10}$/.test(prefijo)) {
    return -1;
  }
  let suma = 0;
  for (let i = 0; i < 10; i++) {
    suma += Number(prefijo[i]) * PESOS[i];
  }
  const resto = suma % 11;
  if (resto === 1) {
    return -1;
  }
  return resto === 0 ? 0 : 11 - resto;
}

/** Quita guiones, espacios y cualquier carácter no numérico. */
export function limpiarCuit(valor: string): string {
  return valor.replace(/\D/g, '');
}

/** `true` si `valor` (con o sin máscara) es un CUIT de 11 dígitos válido. */
export function cuitValido(valor: string): boolean {
  const digitos = limpiarCuit(valor);
  return (
    digitos.length === 11 &&
    verificadorDe(digitos.slice(0, 10)) === Number(digitos[10])
  );
}

/**
 * Normaliza un CUIT a su forma canónica (11 dígitos sin guiones) si es válido,
 * o devuelve `null` cuando tiene una longitud distinta o el dígito verificador
 * no corresponde.
 */
export function normalizarCuit(valor: string): string | null {
  const digitos = limpiarCuit(valor);
  if (digitos.length !== 11) {
    return null;
  }
  if (verificadorDe(digitos.slice(0, 10)) !== Number(digitos[10])) {
    return null;
  }
  return digitos;
}
