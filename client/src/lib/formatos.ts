/** Formatea una fecha ISO (`AAAA-MM-DD`, como la guarda `persona.fecha_nacimiento`)
 * a `dd/mm/aaaa` para la UI. Fuera de rango devuelve el valor crudo. */
export function formatearFechaISO(valor: string | null | undefined): string {
  if (!valor) return '—';
  // Las fechas sin hora (`AAAA-MM-DD`) se interpretan como UTC si se pasan
  // directo a `new Date`. En Argentina eso muestra el día anterior; se arma la
  // fecha en horario local para respetar el día guardado.
  const soloFecha = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor);
  const fecha = soloFecha
    ? new Date(
        Number(soloFecha[1]),
        Number(soloFecha[2]) - 1,
        Number(soloFecha[3]),
      )
    : new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return fecha.toLocaleDateString();
}

/**
 * Formatea una fecha-hora ISO (`timestamptz`, p. ej. `receta.fecha_alta`) a
 * `dd/mm/aaaa HH:MM` local. Fuera de rango devuelve el valor crudo.
 */
export function formatearFechaHora(valor: string | null | undefined): string {
  if (!valor) return '—';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  const dia = fecha.toLocaleDateString('es-AR');
  const hora = fecha.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dia} ${hora}`;
}

/** Etiqueta localizada del sexo biológico tal como viaja en `persona.sexo`. */
export function etiquetaSexo(sexo: string): string {
  return sexo === 'Masculino' || sexo === 'Femenino' ? sexo : 'Otro';
}

/**
 * Edad cumplida en años a partir de una fecha `AAAA-MM-DD`. Devuelve `null` si
 * la fecha falta, es inválida o está en el futuro.
 */
export function calcularEdad(
  fechaNacimiento: string | null | undefined,
  hoy: Date = new Date(),
): number | null {
  if (!fechaNacimiento) return null;
  const [anio, mes, dia] = fechaNacimiento.split('-').map(Number);
  if (!anio || !mes || !dia) return null;

  const nacimiento = new Date(anio, mes - 1, dia);
  if (Number.isNaN(nacimiento.getTime()) || nacimiento > hoy) return null;

  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const antesDelCumple =
    hoy.getMonth() < nacimiento.getMonth() ||
    (hoy.getMonth() === nacimiento.getMonth() &&
      hoy.getDate() < nacimiento.getDate());
  if (antesDelCumple) edad -= 1;
  return Math.max(0, edad);
}
