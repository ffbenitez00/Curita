import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { RecetaForm } from '@/components/recetas/RecetaForm';
import { RecetasTable } from '@/components/recetas/RecetasTable';
import { Pagination } from '@/components/ui/Pagination';
import { SearchField } from '@/components/ui/SearchField';
import { Select } from '@/components/ui/Select';
import { useAuth } from '@/context/AuthContext';
import { useVista } from '@/context/VistaContextValue';
import { useBuscarFarmacos } from '@/hooks/useFarmacos';
import { useProfesionales } from '@/hooks/useProfesionales';
import { useOrdenTabla } from '@/hooks/useOrdenTabla';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import {
  useActualizarReceta,
  useAlertasReceta,
  useMisEmisiones,
} from '@/hooks/useRecetas';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import { aParametrosOrden } from '@/lib/tabla';
import type {
  ActualizarRecetaRequest,
  EstadoReceta,
  RecetaListado,
} from '@/types/receta';

const POR_PAGINA = 10;
const COLUMNAS_ORDEN = [
  'apellido',
  'nombre',
  'farmaco',
  'pendientes',
  'fecha',
  'estado',
] as const;

/**
 * Vista de emisiones: el médico ve las suyas en cualquier hospital; un rol con
 * `recetas.ver_todos` puede elegir de qué médico quiere ver las recetas.
 */
export default function MisEmisiones() {
  const [searchParams, setSearchParams] = useSearchParams();
  const pagina = Number(searchParams.get('pagina') ?? '1');
  const q = searchParams.get('q') ?? '';
  const estado = (searchParams.get('estado') ?? '') as EstadoReceta | '';
  const idPersona = searchParams.get('idPersona') ?? '';
  const [busquedaLocal, setBusquedaLocal] = useState(q);
  const navigate = useNavigate();
  const { session } = useAuth();
  const { vistaActiva } = useVista();
  const tienePermiso = useTienePermiso();
  const puedeElegirMedico = tienePermiso('recetas.ver_todos');

  const { sortDescriptor, onSortChange } = useOrdenTabla({
    columnas: COLUMNAS_ORDEN,
  });
  const { orden, direccion } = aParametrosOrden(sortDescriptor);

  // El listado es cross-hospital: no se acota al hospital de la vista activa.
  const profesionales = useProfesionales(
    {
      orden: 'apellido',
      direccion: 'asc',
      pagina: 1,
      porPagina: 100,
    },
    { enabled: puedeElegirMedico },
  );
  const medicos = (profesionales.data?.filas ?? []).filter(
    (profesional) => profesional.tipo === 'medico',
  );

  const opcionesMedicos = medicos.map((medico) => ({
    value: medico.idPersona,
    label: `${medico.apellido}, ${medico.nombre}`,
  }));
  // Un SUPER_ADMIN también puede figurar como prescriptor: se ofrece a sí mismo
  // aunque no esté en el directorio de profesionales del hospital.
  const persona = session?.persona;
  if (
    persona &&
    !opcionesMedicos.some((opcion) => opcion.value === persona.id)
  ) {
    opcionesMedicos.unshift({
      value: persona.id,
      label: `${persona.apellido}, ${persona.nombre} (vos)`,
    });
  }

  // El listado exige un médico: si no viene en la URL se precarga una opción
  // válida (el propio SUPER_ADMIN si figura como prescriptor, si no el primero).
  useEffect(() => {
    if (!puedeElegirMedico || idPersona || opcionesMedicos.length === 0) return;
    const propia = session?.persona?.id;
    const valor =
      propia && opcionesMedicos.some((opcion) => opcion.value === propia)
        ? propia
        : opcionesMedicos[0].value;
    const next = new URLSearchParams(searchParams);
    next.set('idPersona', valor);
    next.delete('pagina');
    setSearchParams(next, { replace: true });
  }, [
    puedeElegirMedico,
    idPersona,
    opcionesMedicos,
    searchParams,
    session?.persona?.id,
    setSearchParams,
  ]);

  const emisiones = useMisEmisiones(
    {
      ...(idPersona ? { idPersona } : {}),
      q: q || undefined,
      estado: estado || undefined,
      orden,
      direccion,
      pagina: pagina || 1,
      porPagina: POR_PAGINA,
    },
    { enabled: !puedeElegirMedico || Boolean(idPersona) },
  );

  const [recetaEditando, setRecetaEditando] = useState<RecetaListado | null>(
    null,
  );
  const [busquedaFarmaco, setBusquedaFarmaco] = useState('');
  const [paginaFarmaco, setPaginaFarmaco] = useState(1);
  const [farmacoAlerta, setFarmacoAlerta] = useState('');

  const farmacos = useBuscarFarmacos(busquedaFarmaco, {
    permitirVacio: true,
    pagina: paginaFarmaco,
    porPagina: 5,
  });
  const actualizar = useActualizarReceta();
  const alertas = useAlertasReceta({
    // `/recetas/alertas` exige el hospital activo de la vista, aunque la
    // receta pertenezca a otro hospital; el cálculo solo usa paciente/fármaco.
    hospitalId: vistaActiva?.idHospital ?? recetaEditando?.idHospital ?? '',
    idPaciente: recetaEditando?.idPaciente ?? '',
    idFarmaco: farmacoAlerta || recetaEditando?.idFarmaco || '',
  });

  function setParam(nombre: string, valor: string, reiniciarPagina = true) {
    const next = new URLSearchParams(searchParams);
    if (valor) {
      next.set(nombre, valor);
    } else {
      next.delete(nombre);
    }
    if (reiniciarPagina) next.delete('pagina');
    setSearchParams(next, { replace: true });
  }

  function setPagina(valor: string) {
    setParam('pagina', valor && valor !== '1' ? valor : '', false);
  }

  function abrirEdicion(receta: RecetaListado) {
    actualizar.reset();
    setBusquedaFarmaco('');
    setFarmacoAlerta('');
    setRecetaEditando(receta);
  }

  function cerrarEdicion() {
    if (actualizar.isPending) return;
    setRecetaEditando(null);
    setBusquedaFarmaco('');
    setFarmacoAlerta('');
  }

  async function guardarEdicion(payload: ActualizarRecetaRequest) {
    if (!recetaEditando) return;
    try {
      await actualizar.mutateAsync({ id: recetaEditando.id, payload });
      cerrarEdicion();
    } catch {
      // El formulario muestra el error.
    }
  }

  return (
    <section className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Mis emisiones</h1>
        <p className="text-sm text-primary-dark/60">
          {puedeElegirMedico
            ? 'Elegí un médico para ver sus recetas, en cualquier hospital.'
            : 'Recetas que firmaste, en cualquier hospital. Podés editarlas solo mientras no se hayan usado en farmacia.'}
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          value={busquedaLocal}
          onChange={setBusquedaLocal}
          onSearch={(v) => setParam('q', v.trim())}
          placeholder="Buscar por paciente, DNI o fármaco…"
          className="min-w-72"
        />
        {puedeElegirMedico ? (
          <Select
            name="idPersona"
            label="Médico"
            value={idPersona}
            onChange={(v) => setParam('idPersona', v)}
            options={opcionesMedicos}
            placeholder="Elegí un médico"
            className="w-56"
          />
        ) : null}
        <Select
          name="estado"
          label="Estado"
          value={estado}
          onChange={(v) => setParam('estado', v)}
          options={[
            { value: '', label: 'Todos' },
            { value: 'disponible', label: 'Disponible' },
            { value: 'consumida', label: 'Consumida' },
            { value: 'vencida', label: 'Vencida' },
          ]}
          className="w-44"
        />
      </div>

      <RecetasTable
        recetas={emisiones.data.filas}
        isLoading={emisiones.isPending}
        isError={emisiones.isError}
        onRetry={() => void emisiones.refetch()}
        onImprimir={(receta) => {
          const params = new URLSearchParams({ origen: 'emitidas' });
          if (idPersona) params.set('idPersona', idPersona);
          navigate(`/dashboard/recetas/${receta.id}?${params.toString()}`);
        }}
        onEditar={abrirEdicion}
        emptyMessage={
          puedeElegirMedico
            ? 'No hay emisiones para este médico.'
            : 'No emitiste recetas.'
        }
        mostrarHospital
        sortDescriptor={sortDescriptor}
        onSortChange={onSortChange}
      />

      {emisiones.data.totalPaginas > 1 ? (
        <Pagination
          pagina={emisiones.data.pagina}
          totalPaginas={emisiones.data.totalPaginas}
          isLoading={emisiones.isPending}
          onPageChange={(valor) => setPagina(String(valor))}
          renderInfo={(recetaPagina, totalPaginas) =>
            `Página ${recetaPagina} de ${totalPaginas} · ${emisiones.data.total} recetas`
          }
        />
      ) : null}

      {recetaEditando ? (
        <RecetaForm
          key={recetaEditando.id}
          isOpen
          modo="editar"
          receta={recetaEditando}
          onOpenChange={(abierto) => {
            if (!abierto) cerrarEdicion();
          }}
          paciente={{
            idPersona: recetaEditando.idPaciente,
            nombre: recetaEditando.pacienteNombre,
            apellido: recetaEditando.pacienteApellido,
          }}
          idPersonaMedico={recetaEditando.idPersona}
          // El `PATCH` valida `hospitalId` contra la vista activa; la receta
          // puede haberse emitido en otro hospital y ese dato no se modifica.
          hospitalId={vistaActiva?.idHospital ?? recetaEditando.idHospital}
          farmacos={farmacos.farmacos}
          busqueda={busquedaFarmaco}
          onBusqueda={(v) => {
            setBusquedaFarmaco(v);
            setPaginaFarmaco(1);
          }}
          paginaFarmacos={paginaFarmaco}
          totalPaginasFarmacos={farmacos.totalPaginas}
          onPaginaFarmacos={setPaginaFarmaco}
          isLoadingFarmacos={farmacos.isPending}
          isSubmitting={actualizar.isPending}
          errorMessage={mensajeDeError(actualizar.error)}
          errores={erroresPorCampo(actualizar.error)}
          alertas={alertas.alertas}
          isLoadingAlertas={alertas.isPending}
          isErrorAlertas={alertas.isError}
          onFarmacoChange={setFarmacoAlerta}
          onSubmit={() => {}}
          onSubmitEdicion={(payload) => void guardarEdicion(payload)}
        />
      ) : null}
    </section>
  );
}
