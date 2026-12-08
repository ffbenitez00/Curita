import { Button } from '@heroui/react';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';

import { EstudioDetalleModal } from '@/components/estudios/EstudioDetalleModal';
import {
  EstudioFormModal,
  type ResultadoEstudioForm,
} from '@/components/estudios/EstudioFormModal';
import { MisEstudiosTable } from '@/components/estudios/MisEstudiosTable';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { useVista } from '@/context/VistaContextValue';
import {
  useActualizarEstudio,
  useCatalogoCondicionesEstudios,
  useCrearEstudio,
  useDescargarAdjunto,
  useEliminarEstudio,
  useEstudioDetalle,
  useEstudios,
} from '@/hooks/useEstudios';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { mensajeDeError } from '@/lib/api-errors';
import type { EstudioListado } from '@/types/estudio';

const POR_PAGINA = 10;

export default function MisEstudios() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { vistaActiva } = useVista();
  const tienePermiso = useTienePermiso();
  const puedeSubir = tienePermiso('estudios.subir');
  const puedeVer = tienePermiso('estudios.ver');
  const puedeConsultar = puedeSubir || puedeVer;
  const pagina = Number(searchParams.get('pagina') ?? '1');

  const [crearAbierto, setCrearAbierto] = useState(false);
  const [ver, setVer] = useState<EstudioListado | null>(null);
  const [editar, setEditar] = useState<EstudioListado | null>(null);
  const [reintentar, setReintentar] = useState<EstudioListado | null>(null);
  const [eliminar, setEliminar] = useState<EstudioListado | null>(null);

  const { data, isPending, isError, refetch } = useEstudios(
    {
      pagina: pagina || 1,
      porPagina: POR_PAGINA,
    },
    { enabled: puedeConsultar && Boolean(vistaActiva) },
  );
  const catalogo = useCatalogoCondicionesEstudios({
    enabled:
      puedeConsultar &&
      Boolean(vistaActiva) &&
      (crearAbierto || Boolean(editar) || Boolean(reintentar)),
  });
  const detalleVer = useEstudioDetalle(ver?.id ?? null);
  const detalleEditar = useEstudioDetalle(editar?.id ?? null);
  const detalleReintento = useEstudioDetalle(reintentar?.id ?? null);

  const crear = useCrearEstudio();
  const actualizar = useActualizarEstudio();
  const eliminarMutacion = useEliminarEstudio();
  const descarga = useDescargarAdjunto();

  function irAPagina(valor: number) {
    const next = new URLSearchParams(searchParams);
    if (valor <= 1) {
      next.delete('pagina');
    } else {
      next.set('pagina', String(valor));
    }
    setSearchParams(next, { replace: true });
  }

  function abrirCreacion() {
    crear.reset();
    setReintentar(null);
    setCrearAbierto(true);
  }

  function cerrarCreacion() {
    setCrearAbierto(false);
    crear.reset();
  }

  function abrirEdicion(estudio: EstudioListado) {
    actualizar.reset();
    setVer(null);
    setReintentar(null);
    setEditar(estudio);
  }

  function cerrarEdicion() {
    setEditar(null);
    actualizar.reset();
  }

  function abrirReintento(estudio: EstudioListado) {
    crear.reset();
    setVer(null);
    setEditar(null);
    setReintentar(estudio);
  }

  function cerrarReintento() {
    setReintentar(null);
    crear.reset();
  }

  function guardar(resultado: ResultadoEstudioForm) {
    if (resultado.modo === 'alta') {
      crear.mutate(resultado.payload, {
        onSuccess: () => {
          if (reintentar) {
            cerrarReintento();
          } else {
            cerrarCreacion();
          }
        },
      });
      return;
    }
    if (!editar) return;
    actualizar.mutate(
      { idEstudio: editar.id, payload: resultado.payload },
      { onSuccess: cerrarEdicion },
    );
  }

  function confirmarEliminacion() {
    if (!eliminar) return;
    eliminarMutacion.mutate(eliminar.id, {
      onSuccess: () => setEliminar(null),
    });
  }

  if (!puedeConsultar) {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-2xl font-semibold">Mis estudios</h1>
          <p className="text-sm text-primary-dark/60">
            Subí estudios con sus archivos y condiciones. El personal autorizado
            los revisa y, al aprobarlos, quedan asociados a tu historia clínica.
          </p>
        </header>
        <p
          role="alert"
          className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/70"
        >
          Tu rol actual no tiene permiso para ver o subir estudios.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Mis estudios</h1>
          <p className="text-sm text-primary-dark/60">
            Subí estudios con sus archivos y condiciones. El personal autorizado
            los revisa y, al aprobarlos, quedan asociados a tu historia clínica.
          </p>
        </div>
        {puedeSubir ? (
          <Button variant="primary" onPress={abrirCreacion}>
            <Plus className="size-4" aria-hidden="true" />
            Subir estudio
          </Button>
        ) : null}
      </header>

      <MisEstudiosTable
        estudios={data.filas}
        isLoading={isPending}
        isError={isError}
        onRetry={() => void refetch()}
        onVer={(estudio) => {
          descarga.reset();
          setVer(estudio);
        }}
        onEditar={abrirEdicion}
        onEliminar={setEliminar}
        onReintentar={abrirReintento}
      />

      {data.totalPaginas > 1 ? (
        <Pagination
          pagina={data.pagina}
          totalPaginas={data.totalPaginas}
          isLoading={isPending}
          onPageChange={irAPagina}
          renderInfo={(paginaActual, totalPaginas) =>
            `Página ${paginaActual} de ${totalPaginas} · ${data.total} estudios`
          }
        />
      ) : null}

      {crearAbierto ? (
        <EstudioFormModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarCreacion();
          }}
          modo="alta"
          condiciones={catalogo.condiciones}
          isLoadingCondiciones={catalogo.isPending}
          isSubmitting={crear.isPending}
          errorMessage={mensajeDeError(crear.error)}
          onSubmit={guardar}
        />
      ) : null}

      {editar && detalleEditar.isPending ? (
        <Modal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarEdicion();
          }}
          title="Editar estudio"
          description="Cargando los datos del estudio…"
          isLoading
          cancelLabel="Cerrar"
        >
          <p>Cargando…</p>
        </Modal>
      ) : null}

      {editar && detalleEditar.isError ? (
        <Modal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarEdicion();
          }}
          title="Editar estudio"
          isError
          errorMessage="No se pudo cargar el estudio para editarlo."
          confirmLabel="Reintentar"
          onConfirm={() => void detalleEditar.refetch()}
          cancelLabel="Cerrar"
        >
          <p>No se pudo cargar el estudio.</p>
        </Modal>
      ) : null}

      {editar && detalleEditar.detalle ? (
        <EstudioFormModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarEdicion();
          }}
          modo="edicion"
          estudio={detalleEditar.detalle}
          condiciones={catalogo.condiciones}
          isLoadingCondiciones={catalogo.isPending}
          isSubmitting={actualizar.isPending}
          errorMessage={mensajeDeError(actualizar.error)}
          onSubmit={guardar}
        />
      ) : null}

      {reintentar && detalleReintento.isPending ? (
        <Modal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarReintento();
          }}
          title="Reintentar carga"
          description="Cargando los datos del estudio rechazado…"
          isLoading
          cancelLabel="Cerrar"
        >
          <p>Cargando…</p>
        </Modal>
      ) : null}

      {reintentar && detalleReintento.isError ? (
        <Modal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarReintento();
          }}
          title="Reintentar carga"
          isError
          errorMessage="No se pudo cargar el estudio rechazado."
          confirmLabel="Reintentar"
          onConfirm={() => void detalleReintento.refetch()}
          cancelLabel="Cerrar"
        >
          <p>No se pudo cargar el estudio.</p>
        </Modal>
      ) : null}

      {reintentar && detalleReintento.detalle ? (
        <EstudioFormModal
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) cerrarReintento();
          }}
          modo="alta"
          estudio={detalleReintento.detalle}
          condiciones={catalogo.condiciones}
          isLoadingCondiciones={catalogo.isPending}
          isSubmitting={crear.isPending}
          errorMessage={mensajeDeError(crear.error)}
          onSubmit={guardar}
        />
      ) : null}

      {ver ? (
        <EstudioDetalleModal
          estudio={ver}
          detalle={detalleVer.detalle}
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) {
              setVer(null);
              descarga.reset();
            }
          }}
          isLoading={detalleVer.isPending}
          isError={detalleVer.isError}
          onRetry={() => void detalleVer.refetch()}
          onEditar={() => abrirEdicion(ver)}
          onDescargar={(adjunto) =>
            descarga.mutate({ idEstudio: ver.id, adjunto })
          }
          descargandoId={
            descarga.isPending ? (descarga.variables?.adjunto.id ?? null) : null
          }
        />
      ) : null}

      <Modal
        isOpen={eliminar !== null}
        onOpenChange={(abierto) => {
          if (!abierto) {
            setEliminar(null);
            eliminarMutacion.reset();
          }
        }}
        title="Eliminar estudio"
        description={eliminar?.descripcion}
        isLoading={eliminarMutacion.isPending}
        isError={eliminarMutacion.isError}
        errorMessage={mensajeDeError(eliminarMutacion.error)}
        confirmLabel="Eliminar estudio"
        confirmVariant="danger-soft"
        onConfirm={confirmarEliminacion}
      >
        <p className="text-sm text-primary-dark/70">
          El estudio y sus archivos dejarán de estar disponibles. Esta acción
          solo es posible mientras el estudio está pendiente.
        </p>
      </Modal>
    </div>
  );
}
