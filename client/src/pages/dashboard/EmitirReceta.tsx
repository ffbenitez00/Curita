import { Button } from '@heroui/react';
import { ArrowLeft } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { RecetaForm } from '@/components/recetas/RecetaForm';
import { HospitalScopeSelect } from '@/components/usuarios/HospitalScopeSelect';
import { useAuth } from '@/context/AuthContext';
import { useAbrirFormularioIA } from '@/context/ia-formularios';
import { useVista } from '@/context/VistaContextValue';
import { useBuscarFarmacos } from '@/hooks/useFarmacos';
import { useHospitalScope } from '@/hooks/useHospitalScope';
import { usePacientes } from '@/hooks/usePacientes';
import { useAlertasReceta, useCrearReceta } from '@/hooks/useRecetas';
import { useTienePermiso } from '@/hooks/useTienePermiso';
import { erroresPorCampo, mensajeDeError } from '@/lib/api-errors';
import { VISTAS_POR_ORIGEN_RECETA } from '@/lib/recetas';

export default function EmitirReceta() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { session } = useAuth();
  const { vistaActiva } = useVista();
  const tienePermiso = useTienePermiso();

  const puedeEmitir = tienePermiso('recetas.emitir');
  const puedeVerPacientes = tienePermiso('pacientes.ver');
  const puedeVerFarmacos = tienePermiso('farmacos.ver');

  const {
    hospitalId,
    esGlobal,
    hospitales,
    isPending: isHospitalesLoading,
    setHospitalId,
    puedeCambiarPorContexto,
  } = useHospitalScope();
  const search = searchParams.get('search') ?? '';
  const [dni, setDni] = useState(search);
  const [busquedaFarmaco, setBusquedaFarmaco] = useState('');
  const [farmacoAlerta, setFarmacoAlerta] = useState('');
  const pacienteInput = useRef<HTMLInputElement>(null);

  // La vista ya es el formulario: la carga guiada solo enfoca la búsqueda del
  // paciente. Elegir un paciente real sigue siendo manual, nunca lo inventa IA.
  useAbrirFormularioIA('receta', () => {
    if (puedeEmitir) pacienteInput.current?.focus();
  });

  const pacienteBuscado = usePacientes(
    { search, pagina: 1, porPagina: 5 },
    { enabled: puedeEmitir && puedeVerPacientes && search.trim() !== '' },
  );
  const paciente =
    pacienteBuscado.data.filas.length > 0
      ? pacienteBuscado.data.filas[0]
      : null;

  const [paginaFarmaco, setPaginaFarmaco] = useState(1);
  const farmacos = useBuscarFarmacos(busquedaFarmaco, {
    permitirVacio: true,
    pagina: paginaFarmaco,
    porPagina: 5,
    enabled: puedeEmitir && puedeVerFarmacos && Boolean(hospitalId),
  });
  const crearReceta = useCrearReceta();
  const alertas = useAlertasReceta({
    hospitalId: puedeEmitir ? hospitalId : '',
    idPaciente: puedeEmitir ? (paciente?.idPersona ?? '') : '',
    idFarmaco: puedeEmitir ? farmacoAlerta : '',
  });

  function actualizarBusqueda(valor: string) {
    setFarmacoAlerta('');
    const next = new URLSearchParams(searchParams);
    if (valor.trim()) {
      next.set('search', valor.trim());
    } else {
      next.delete('search');
    }
    setSearchParams(next, { replace: true });
  }

  // El médico no tiene acceso a "Recetas" del sistema: su retorno natural es
  // "Mis emisiones", igual que en la vista imprimible.
  const veRecetasDelSistema = VISTAS_POR_ORIGEN_RECETA.recetas.roles.includes(
    vistaActiva?.nombre ?? '',
  );
  const rutaRetorno = veRecetasDelSistema
    ? '/dashboard/recetas'
    : '/dashboard/recetas/emitidas';
  const etiquetaRetorno = veRecetasDelSistema
    ? 'Volver a recetas'
    : 'Volver a mis emisiones';

  function handleSubmit(
    payload: Parameters<typeof crearReceta.mutateAsync>[0],
  ) {
    void crearReceta.mutateAsync(payload, {
      onSuccess: () => {
        navigate(rutaRetorno);
      },
    });
  }

  const idPersonaMedico = session?.persona?.id ?? null;

  if (!puedeEmitir) {
    return (
      <section className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Emitir receta</h1>
            <p className="text-sm text-primary-dark/60">
              Buscá el paciente por DNI, elegí el fármaco y registrá la
              prescripción.
            </p>
          </div>
          <Button
            variant="ghost"
            onPress={() => navigate(rutaRetorno)}
            className="gap-1"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            {etiquetaRetorno}
          </Button>
        </header>
        <p
          role="alert"
          className="rounded-lg border border-border bg-pure-white p-6 text-center text-sm text-primary-dark/70"
        >
          Tu rol actual no tiene permiso para emitir recetas.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Emitir receta</h1>
          <p className="text-sm text-primary-dark/60">
            Buscá el paciente por DNI, elegí el fármaco y registrá la
            prescripción.
          </p>
        </div>
        <Button
          variant="ghost"
          onPress={() => navigate(rutaRetorno)}
          className="gap-1"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {etiquetaRetorno}
        </Button>
      </header>

      <div className="space-y-4 rounded-lg border border-border bg-pure-white p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Hospital que emite la receta</p>
            <p className="text-xs text-primary-dark/60">
              La prescripción quedará registrada a nombre de este hospital.
            </p>
          </div>
          <HospitalScopeSelect
            hospitales={hospitales}
            value={hospitalId}
            onChange={setHospitalId}
            isLoading={isHospitalesLoading}
            esGlobal={esGlobal}
            puedeCambiarPorContexto={puedeCambiarPorContexto}
            className="w-full sm:w-80"
          />
        </div>
        {!puedeVerPacientes ? (
          <p role="alert" className="text-sm text-red-600">
            Tu rol actual no tiene permiso para buscar pacientes.
          </p>
        ) : null}
        {!puedeVerFarmacos ? (
          <p role="alert" className="text-sm text-red-600">
            Tu rol actual no tiene permiso para buscar fármacos.
          </p>
        ) : null}
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Paciente (DNI, nombre o apellido)</span>
          <div className="flex flex-wrap gap-2">
            <input
              ref={pacienteInput}
              type="search"
              value={dni}
              onChange={(e) => setDni(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  actualizarBusqueda(dni);
                }
              }}
              placeholder="30123456"
              disabled={!puedeVerPacientes}
              className="w-64 rounded-md border border-border px-3 py-2 text-sm disabled:opacity-60"
            />
            <Button
              variant="secondary"
              onPress={() => actualizarBusqueda(dni)}
              isDisabled={!puedeVerPacientes || pacienteBuscado.isPending}
            >
              Buscar paciente
            </Button>
          </div>
        </label>

        {search.trim() === '' ? (
          <p className="text-sm text-primary-dark/60">
            Ingresá un DNI o apellido para buscar al paciente.
          </p>
        ) : !puedeVerPacientes ? null : pacienteBuscado.isPending ? (
          <p className="text-sm text-primary-dark/60">Buscando paciente…</p>
        ) : paciente ? (
          <p className="text-sm">
            Paciente elegido:{' '}
            <span className="font-medium">
              {paciente.apellido}, {paciente.nombre}
            </span>{' '}
            (DNI {paciente.numeroDocumento})
          </p>
        ) : pacienteBuscado.isError ? (
          <p role="alert" className="text-sm text-red-600">
            {mensajeDeError(pacienteBuscado.error) ??
              'No se pudo buscar el paciente.'}
          </p>
        ) : (
          <p className="text-sm text-red-600">
            No se encontró ningún paciente con esa búsqueda.
          </p>
        )}

        {!hospitalId ? (
          <p role="alert" className="text-sm text-red-600">
            {esGlobal
              ? 'Elegí un hospital para emitir la receta.'
              : 'No hay un hospital activo en la vista para emitir la receta.'}
          </p>
        ) : null}
      </div>

      {paciente && puedeVerFarmacos ? (
        <RecetaForm
          key={paciente.idPersona}
          isOpen
          onOpenChange={(abierto) => {
            if (!abierto) {
              setDni('');
              actualizarBusqueda('');
            }
          }}
          paciente={paciente}
          idPersonaMedico={idPersonaMedico}
          hospitalId={hospitalId}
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
          isSubmitting={crearReceta.isPending}
          errorMessage={mensajeDeError(crearReceta.error)}
          errores={erroresPorCampo(crearReceta.error)}
          alertas={alertas.alertas}
          isLoadingAlertas={alertas.isPending}
          isErrorAlertas={alertas.isError}
          onFarmacoChange={setFarmacoAlerta}
          onSubmit={handleSubmit}
        />
      ) : null}
    </section>
  );
}
