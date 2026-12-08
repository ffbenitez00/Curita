import type { ContraindicadoCon } from '@/types/condicion';

/** Fila de `GET /farmacos`: el catálogo completo alcanza para tabla y selects. */
export type FarmacoListado = {
  id: string;
  nombreComercial: string;
  /** GTIN-14 inventado en el seed; identifica el envase en la captura GS1. */
  gtin: string;
  descripcion: string | null;
  presentacion: string | null;
  cantidad: number | null;
  unidad: string | null;
  laboratorio: string | null;
  fechaAlta: string;
};

export type ListarFarmacosResponse = {
  filas: FarmacoListado[];
  total: number;
};

/** Principio activo o excipiente del fármaco, con su cantidad en la composición. */
export type ComponenteComposicion = {
  id: string;
  nombre: string;
  cantidad: number | null;
  unidad: string | null;
};

/** Los excipientes tienen además su función (vehículo, conservante, ...). */
export type ExcipienteComposicion = ComponenteComposicion & {
  funcion: string | null;
};

export type ContraindicacionCondicion = {
  idCondicion: string;
  nombre: string;
};

export type ContraindicacionFarmaco = {
  idFarmaco: string;
  nombreComercial: string;
};

/** `GET /farmacos/:id`: ficha completa con composición y contraindicaciones. */
export type FarmacoDetalle = FarmacoListado & {
  principiosActivos: ComponenteComposicion[];
  excipientes: ExcipienteComposicion[];
  contraindicadoEn: ContraindicacionCondicion[];
  contraindicadoCon: ContraindicadoCon[];
};

/** Componente de la composición tal como se envía al dar de alta. */
export type ComponenteAlta = {
  cantidad: number | null;
  unidad: string | null;
};

/** Elemento de una fila del formulario de composición (PA o excipiente). */
export type ComponenteFormRow = ComponenteAlta & {
  id: string;
};

/** Body de `POST /farmacos`. Inferido de `crearFarmacoBodySchema` del server. */
export type CrearFarmacoRequest = {
  nombreComercial: string;
  gtin: string;
  descripcion?: string | null;
  presentacion?: string | null;
  cantidad?: number | null;
  unidad?: string | null;
  laboratorio?: string | null;
  principiosActivos: {
    idPrincipioActivo: string;
    cantidad?: number | null;
    unidad?: string | null;
  }[];
  excipientes: {
    idExcipiente: string;
    cantidad?: number | null;
    unidad?: string | null;
    funcion?: string | null;
  }[];
  contraindicadoEn: string[];
  contraindicadoCon: string[];
};

/** Catálogo global para los pickers del alta (`GET /principios-activos`). */
export type PrincipioActivoListado = { id: string; nombre: string };
/** Catálogo global para los pickers del alta (`GET /excipientes`). */
export type ExcipienteListado = { id: string; nombre: string };

/** Body de `PATCH /farmacos/:id`: mismo contrato que el alta (reemplazo). */
export type ActualizarFarmacoRequest = CrearFarmacoRequest;

/** Body del alta de los catálogos globales de composición. */
export type NombreCatalogoRequest = { nombre: string };
