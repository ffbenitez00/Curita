export type ApiErrorDetail = {
  field: string;
  message: string;
};

export type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: ApiErrorDetail[];
  };
};

export type Paginado<T> = {
  items: T[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
};
