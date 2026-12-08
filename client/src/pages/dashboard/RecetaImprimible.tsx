import { Button } from '@heroui/react';
import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { RecetaImprimible } from '@/components/recetas/RecetaImprimible';
import { useAuth } from '@/context/AuthContext';
import { useVista } from '@/context/VistaContextValue';
import { useRecetaDetalle } from '@/hooks/useRecetas';
import { VISTAS_POR_ORIGEN_RECETA, resolverOrigenReceta } from '@/lib/recetas';

/**
 * Vista imprimible de una receta (`/dashboard/recetas/:id`). El parámetro
 * `origen` viene del listado que abrió la receta y define el destino de
 * "Volver". Sin parámetro se infiere del rol activo, para que un acceso directo
 * por URL también caiga en la vista correcta.
 */
export default function RecetaImprimiblePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const detalle = useRecetaDetalle(id);
  const { session } = useAuth();
  const { vistaActiva } = useVista();
  const [sinAcceso, setSinAcceso] = useState(false);

  const origen = resolverOrigenReceta(
    searchParams.get('origen'),
    vistaActiva?.nombre,
  );
  const destino = VISTAS_POR_ORIGEN_RECETA[origen];

  // Los mismos permisos/roles que exige el `RequirePermiso` de la ruta destino.
  // Si otro rol de la sesión lo cubre, navegar muestra el aviso de cambio de
  // rol del guard; si ninguno lo cubre, mostramos el aviso acá.
  const rolesCompatibles = (session?.roles ?? []).filter(
    (rol) =>
      rol.permisos.includes('recetas.ver') &&
      (!destino.roles || destino.roles.includes(rol.nombre)),
  );

  function volver() {
    if (rolesCompatibles.length === 0) {
      setSinAcceso(true);
      return;
    }
    setSinAcceso(false);
    // Si el administrador estaba filtrando por médico, conserva ese filtro al
    // volver a "Mis emisiones".
    const params = new URLSearchParams();
    const idPersona = searchParams.get('idPersona');
    if (origen === 'emitidas' && idPersona) params.set('idPersona', idPersona);
    const query = params.toString();
    navigate(query ? `${destino.to}?${query}` : destino.to);
  }

  return (
    <RecetaImprimible
      detalle={detalle.data}
      isLoading={detalle.isPending}
      isError={detalle.isError}
      onRetry={() => void detalle.refetch()}
      onVolver={volver}
      volverLabel={destino.label}
      avisoVolver={
        sinAcceso ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/30 bg-warning/10 p-3 print:hidden"
          >
            <div>
              <p className="text-sm font-medium">
                Acceso denegado a {destino.nombre}
              </p>
              <p className="text-xs text-primary-dark/60">
                Ninguno de tus roles habilita esa vista. Elegí otro contexto
                desde el inicio del dashboard.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onPress={() => navigate('/dashboard')}
            >
              Ir al inicio
            </Button>
          </div>
        ) : undefined
      }
    />
  );
}
