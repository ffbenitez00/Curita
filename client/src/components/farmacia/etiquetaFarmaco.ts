import type { FarmacoListado } from '@/types/farmaco';

/** Etiqueta compacta para los selects: "Nombre · presentación · laboratorio". */
export function etiquetaFarmaco(farmaco: FarmacoListado): string {
  return [farmaco.nombreComercial, farmaco.presentacion, farmaco.laboratorio]
    .filter(Boolean)
    .join(' · ');
}
