import { useNavigate, useParams } from 'react-router';

import { RecetaImprimible } from '@/components/recetas/RecetaImprimible';
import { useRecetaDetalle } from '@/hooks/useRecetas';

/** Vista imprimible de una receta (`/dashboard/recetas/:id`). */
export default function RecetaImprimiblePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const detalle = useRecetaDetalle(id);

  return (
    <RecetaImprimible
      detalle={detalle.data}
      isLoading={detalle.isPending}
      isError={detalle.isError}
      onRetry={() => void detalle.refetch()}
      onVolver={() => navigate('/dashboard/recetas')}
    />
  );
}
