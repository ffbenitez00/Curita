import { Button } from '@heroui/react';
import { HeartPulse, Plus } from 'lucide-react';
import { useState } from 'react';

import { CondicionFormModal } from '@/components/condiciones/CondicionFormModal';
import { CondicionesTable } from '@/components/condiciones/CondicionesTable';
import { ContraindicacionesPanel } from '@/components/condiciones/ContraindicacionesPanel';
import type { PestanaContraindicacion } from '@/components/condiciones/ContraindicacionesPanel';
import { Modal } from '@/components/ui/Modal';
import {
  useBuscarFarmacos,
  useCondiciones,
  useCondicionesMutations,
  useFarmacoDetalle,
} from '@/hooks/useCondiciones';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { mensajeDeError } from '@/lib/api-errors';
import type {
  Condicion,
  CrearCondicionRequest,
  EditarCondicionRequest,
} from '@/types/condicion';

type FormState =
  { modo: 'alta' } | { modo: 'edicion'; condicion: Condicion } | null;

export default function Condiciones() {
  const tienePermiso = useTienePermiso();
  // La vista exige `condiciones.ver` (la ruta y la nav); la escritura, el de
  // gestión. Mismo patrón que `HOSPITAL_ADMIN` en `/dashboard/roles`.
  const puedeGestionar = tienePermiso('condiciones.gestionar');

  const { condiciones, isPending, isError, refetch } = useCondiciones({
    enabled: tienePermiso('condiciones.ver'),
  });
  const mutaciones = useCondicionesMutations();

  const [form, setForm] = useState<FormState>(null);
  const [baja, setBaja] = useState<Condicion | null>(null);
  const [panelAbierto, setPanelAbierto] = useState(false);
  const [pestana, setPestana] = useState<PestanaContraindicacion>('condicion');
  const [idCondicion, setIdCondicion] = useState('');
  const [idFarmacoBase, setIdFarmacoBase] = useState('');

  // Una búsqueda por cada select de fármacos del panel.
  const [busquedaEn, setBusquedaEn] = useState('');
  const [busquedaBase, setBusquedaBase] = useState('');
  const [busquedaCon, setBusquedaCon] = useState('');

  const [paginaEn, setPaginaEn] = useState(1);
  const [paginaBase, setPaginaBase] = useState(1);
  const [paginaCon, setPaginaCon] = useState(1);
  const opcionesEn = useBuscarFarmacos(busquedaEn, {
    permitirVacio: true,
    pagina: paginaEn,
    porPagina: 5,
  });
  const opcionesBase = useBuscarFarmacos(busquedaBase, {
    permitirVacio: true,
    pagina: paginaBase,
    porPagina: 5,
  });
  const opcionesCon = useBuscarFarmacos(busquedaCon, {
    permitirVacio: true,
    pagina: paginaCon,
    porPagina: 5,
  });
  const detalle = useFarmacoDetalle(idFarmacoBase || null);

  const condicionSeleccionada =
    condiciones.find((item) => item.id === idCondicion) ??
    condiciones[0] ??
    null;

  function guardar(payload: CrearCondicionRequest | EditarCondicionRequest) {
    if (form?.modo === 'alta') {
      mutaciones.crear.mutate(payload as CrearCondicionRequest, {
        // El modal se cierra recien cuando el server acepto.
        onSuccess: () => setForm(null),
      });
    } else if (form?.modo === 'edicion') {
      mutaciones.editar.mutate(
        { id: form.condicion.id, payload: payload as EditarCondicionRequest },
        { onSuccess: () => setForm(null) },
      );
    }
  }

  function confirmarBaja() {
    if (!baja) return;
    mutaciones.darDeBaja.mutate(baja.id, { onSuccess: () => setBaja(null) });
  }

  const isPanelSaving =
    mutaciones.agregarContraindicacionEn.isPending ||
    mutaciones.quitarContraindicacionEn.isPending ||
    mutaciones.agregarContraindicacionCon.isPending ||
    mutaciones.quitarContraindicacionCon.isPending;

  const errorPanel =
    mensajeDeError(
      mutaciones.agregarContraindicacionEn.error ??
        mutaciones.quitarContraindicacionEn.error ??
        mutaciones.agregarContraindicacionCon.error ??
        mutaciones.quitarContraindicacionCon.error,
    ) ?? undefined;

  function abrirPanel(pestanaInicial: PestanaContraindicacion) {
    setPestana(pestanaInicial);
    setPanelAbierto(true);
  }

  const base = idFarmacoBase
    ? {
        nombre: detalle.detalle?.nombreComercial ?? null,
        relacionados: detalle.detalle?.contraindicadoCon ?? [],
        isLoading: detalle.isPending,
      }
    : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            Condiciones y contraindicaciones
          </h1>
          <p className="text-sm text-primary-dark/60">
            Catálogo global de condiciones y sus fármacos contraindicados.
          </p>
        </div>
        <div className="flex gap-2">
          {puedeGestionar ? (
            <Button variant="primary" onPress={() => setForm({ modo: 'alta' })}>
              <Plus className="size-4" aria-hidden="true" />
              Nueva condición
            </Button>
          ) : null}
          <Button variant="outline" onPress={() => abrirPanel('condicion')}>
            <HeartPulse className="size-4" aria-hidden="true" />
            Contraindicaciones
          </Button>
        </div>
      </header>

      <CondicionesTable
        condiciones={condiciones}
        isLoading={isPending}
        isError={isError}
        onRetry={() => void refetch()}
        puedeGestionar={puedeGestionar}
        onEditar={(condicion) => setForm({ modo: 'edicion', condicion })}
        onDarDeBaja={setBaja}
      />

      <CondicionFormModal
        key={
          form
            ? form.modo === 'edicion'
              ? `edicion-${form.condicion.id}`
              : 'alta'
            : 'cerrado'
        }
        isOpen={form !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setForm(null);
        }}
        modo={form?.modo ?? 'alta'}
        condicion={form?.modo === 'edicion' ? form.condicion : null}
        isSubmitting={
          form?.modo === 'alta'
            ? mutaciones.crear.isPending
            : mutaciones.editar.isPending
        }
        errorMessage={
          mensajeDeError(
            form?.modo === 'alta'
              ? (mutaciones.crear.error ?? null)
              : (mutaciones.editar.error ?? null),
          ) ?? undefined
        }
        onSubmit={guardar}
      />

      <Modal
        isOpen={baja !== null}
        onOpenChange={(abierto) => {
          if (!abierto) setBaja(null);
        }}
        title="Dar de baja la condición"
        description={`${baja?.nombre ?? ''} deja de aparecer en el catálogo.`}
        isLoading={mutaciones.darDeBaja.isPending}
        isError={mutaciones.darDeBaja.isError}
        errorMessage={mensajeDeError(mutaciones.darDeBaja.error)}
        confirmLabel="Dar de baja"
        confirmVariant="danger-soft"
        onConfirm={confirmarBaja}
      >
        <p className="text-sm text-primary-dark/70">
          Se trata de una baja lógica: el nombre queda libre para reutilizarse.
        </p>
      </Modal>

      <ContraindicacionesPanel
        key={panelAbierto ? 'abierto' : 'cerrado'}
        isOpen={panelAbierto}
        onOpenChange={(abierto) => {
          if (!abierto) setPanelAbierto(false);
        }}
        pestana={pestana}
        onPestanaChange={setPestana}
        condiciones={condiciones}
        condicionSeleccionada={condicionSeleccionada}
        onCondicionChange={setIdCondicion}
        idFarmacoBase={idFarmacoBase}
        onFarmacoBaseChange={setIdFarmacoBase}
        base={base}
        busquedas={{
          en: {
            busqueda: busquedaEn,
            onBusqueda: (v) => {
              setBusquedaEn(v);
              setPaginaEn(1);
            },
            opciones: opcionesEn.farmacos,
            pagina: paginaEn,
            totalPaginas: opcionesEn.totalPaginas,
            onPagina: setPaginaEn,
            isLoading: opcionesEn.isPending,
          },
          base: {
            busqueda: busquedaBase,
            onBusqueda: (v) => {
              setBusquedaBase(v);
              setPaginaBase(1);
            },
            opciones: opcionesBase.farmacos,
            pagina: paginaBase,
            totalPaginas: opcionesBase.totalPaginas,
            onPagina: setPaginaBase,
            isLoading: opcionesBase.isPending,
          },
          con: {
            busqueda: busquedaCon,
            onBusqueda: (v) => {
              setBusquedaCon(v);
              setPaginaCon(1);
            },
            opciones: opcionesCon.farmacos,
            pagina: paginaCon,
            totalPaginas: opcionesCon.totalPaginas,
            onPagina: setPaginaCon,
            isLoading: opcionesCon.isPending,
          },
        }}
        puedeGestionar={puedeGestionar}
        isSaving={isPanelSaving}
        errorMessage={errorPanel}
        onAgregarEn={(idFarmaco) => {
          if (!condicionSeleccionada) return;
          mutaciones.agregarContraindicacionEn.mutate({
            idCondicion: condicionSeleccionada.id,
            idFarmaco,
          });
        }}
        onQuitarEn={(idFarmaco) => {
          if (!condicionSeleccionada) return;
          mutaciones.quitarContraindicacionEn.mutate({
            idCondicion: condicionSeleccionada.id,
            idContraindicado: idFarmaco,
          });
        }}
        onAgregarCon={(idRelacionado) => {
          if (!idFarmacoBase) return;
          mutaciones.agregarContraindicacionCon.mutate({
            idFarmaco: idFarmacoBase,
            idRelacionado,
          });
        }}
        onQuitarCon={(idRelacionado) => {
          if (!idFarmacoBase) return;
          mutaciones.quitarContraindicacionCon.mutate({
            idFarmaco: idFarmacoBase,
            idRelacionado,
          });
        }}
      />
    </div>
  );
}
