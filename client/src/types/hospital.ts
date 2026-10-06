export type Hospital = {
  id: string;
  nombre: string;
};

export type ListarHospitalesResponse = {
  items: Hospital[];
  total: number;
};