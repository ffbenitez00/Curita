import type { FarmacoListado } from '@/types/farmaco';

/** Etiqueta compacta para los selects: "Nombre · GTIN · presentación · laboratorio". */
export function etiquetaFarmaco(farmaco: FarmacoListado): string {
  return [
    farmaco.nombreComercial,
    farmaco.gtin,
    farmaco.presentacion,
    farmaco.laboratorio,
  ]
    .filter(Boolean)
    .join(' · ');
}
