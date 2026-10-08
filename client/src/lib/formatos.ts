/** Formatea una fecha ISO (`AAAA-MM-DD`, como la guarda `persona.fecha_nacimiento`)
 * a `dd/mm/aaaa` para la UI. Fuera de rango devuelve el valor crudo. */
export function formatearFechaISO(valor: string | null | undefined): string {
  if (!valor) return '—';
  const fecha = new Date(`${valor}T00:00:00Z`);
  if (Number.isNaN(fecha.getTime())) return valor;
  return fecha.toLocaleDateString('es-AR');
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
