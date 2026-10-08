/**
 * URL pública del logo institucional de un hospital.
 *
 * El server guarda el archivo como `{idHospital}.png` y lo sirve en `/logos`.
 * El client lo pide por `/api/logos/...`: el reverse proxy (Vite dev y nginx)
 * deja fuera del rewrite a `/api`, así que el server lo ve en `/logos/...`.
 * La presencia real del archivo no se asegura: cada vista muestra su fallback
 * (`HospitalLogo` con iniciales u oculto).
 */
export function urlLogo(idHospital: string): string {
  return `/api/logos/${idHospital}.png`;
}
