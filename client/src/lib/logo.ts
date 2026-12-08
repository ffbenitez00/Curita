/**
 * URL pública del logo institucional de un hospital.
 *
 * El server devuelve una ruta opaca como
 * `/logos/<token>/hospital-logo.png`; el nombre del archivo no contiene el id
 * del hospital. El client la pide por `/api/logos/...`: el reverse proxy (Vite
 * dev y nginx) deja fuera del rewrite a `/api`, así que el server la ve en
 * `/logos/...`.
 *
 * `null` significa que el hospital no tiene logo: cada vista decide su
 * fallback (`HospitalLogo` con iniciales u oculto).
 */
export function urlLogo(logoUrl: string | null | undefined): string | null {
  if (!logoUrl) return null;
  return logoUrl.startsWith('/logos/') ? `/api${logoUrl}` : logoUrl;
}
