import { useMutation, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';

import { mensajeDeError } from '@/lib/api-errors';
import {
  guardarHistorialAsistente,
  leerHistorialAsistente,
} from '@/lib/preferencias-ia';
import { consultarAsistente, getRutasIA } from '@/services/ia.service';
import type {
  ConsultarAsistenteInput,
  EstadoFormularioIA,
  MensajeChatIA,
  RespuestaAsistente,
} from '@/types/ia';

type Variables = ConsultarAsistenteInput;

type EstadoHistorial = {
  usuarioId: string | null;
  mensajes: MensajeChatIA[];
};

function nuevoId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function historialInicial(usuarioId: string | null): EstadoHistorial {
  return {
    usuarioId,
    mensajes: usuarioId ? leerHistorialAsistente(usuarioId) : [],
  };
}

/**
 * Estado del widget. El catálogo y los formularios vienen del servidor y se
 * revalidan por vista activa; el historial es local y queda aislado por usuario.
 */
export function useAsistenteIA(
  habilitado: boolean,
  idVista: string | null,
  usuarioId: string | null,
) {
  const [abiertoSolicitado, setAbierto] = useState(false);
  const [estadoHistorial, setEstadoHistorial] = useState<EstadoHistorial>(() =>
    historialInicial(usuarioId),
  );

  // Derivado, no efecto: un cambio de usuario nunca muestra la conversación
  // anterior aunque el componente todavía no haya vuelto a renderizarse.
  const historial =
    estadoHistorial.usuarioId === usuarioId
      ? estadoHistorial.mensajes
      : historialInicial(usuarioId).mensajes;

  const abierto = habilitado && abiertoSolicitado;

  const catalogo = useQuery({
    queryKey: ['ia', 'rutas', idVista],
    queryFn: getRutasIA,
    enabled: habilitado && abierto && idVista !== null,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  const consulta = useMutation<RespuestaAsistente, Error, Variables>({
    mutationFn: consultarAsistente,
    retry: false,
    onSuccess: (respuesta, variables) => {
      if (!usuarioId) return;
      setEstadoHistorial((previo) => {
        const mensajes =
          previo.usuarioId === usuarioId
            ? previo.mensajes
            : leerHistorialAsistente(usuarioId);
        const siguiente = [
          ...mensajes,
          {
            id: nuevoId(),
            rol: 'usuario' as const,
            contenido: variables.pregunta,
          },
          {
            id: nuevoId(),
            rol: 'asistente' as const,
            contenido: respuesta.respuesta,
            rutas: respuesta.rutas.map((ruta) => ruta.id),
            formulario: respuesta.formularioSugerido
              ? {
                  id: respuesta.formularioSugerido.id,
                  titulo: respuesta.formularioSugerido.titulo,
                  ruta: respuesta.formularioSugerido.ruta,
                }
              : undefined,
            faltan: respuesta.faltan,
            normalizaciones: respuesta.normalizaciones,
          },
        ];
        guardarHistorialAsistente(usuarioId, siguiente);
        return { usuarioId, mensajes: siguiente };
      });
    },
  });

  const consultar = (
    pregunta: string,
    formularioId?: string,
    campoPendiente?: string,
    camposPendientes?: string[],
    estadoFormulario?: EstadoFormularioIA,
  ) => {
    consulta.reset();
    const pendientesDelHistorial =
      formularioId && !camposPendientes
        ? ([...historial]
            .reverse()
            .find((mensaje) => mensaje.rol === 'asistente')?.faltan ?? [])
        : [];
    const pendientes = camposPendientes ?? pendientesDelHistorial;
    consulta.mutate({
      pregunta,
      formularioId,
      campoPendiente: campoPendiente ?? pendientes[0],
      camposPendientes: pendientes.length > 0 ? pendientes : undefined,
      estadoFormulario,
      historial: historial.slice(-8).map(({ rol, contenido }) => ({
        rol,
        contenido,
      })),
    });
  };

  const limpiar = useCallback(() => {
    consulta.reset();
    setEstadoHistorial({ usuarioId, mensajes: [] });
    if (usuarioId) guardarHistorialAsistente(usuarioId, []);
  }, [consulta, usuarioId]);

  // La respuesta de una carga guiada trae el descriptor del formulario: lo
  // sumamos al catálogo aunque el widget se acabe de abrir y todavía no haya
  // cargado `GET /ia/rutas`.
  const formularios = useMemo(() => {
    const porId = new Map(
      (catalogo.data?.formularios ?? []).map((formulario) => [
        formulario.id,
        formulario,
      ]),
    );
    const sugerido = consulta.data?.formularioSugerido;
    if (sugerido && !porId.has(sugerido.id)) porId.set(sugerido.id, sugerido);
    return [...porId.values()];
  }, [catalogo.data, consulta.data]);

  return {
    abierto,
    setAbierto,
    rutas: catalogo.data?.rutas ?? [],
    formularios,
    historial,
    respuesta: consulta.data ?? null,
    error: consulta.error
      ? (mensajeDeError(consulta.error) ?? 'No se pudo consultar al asistente.')
      : null,
    isLoading: consulta.isPending,
    consultar,
    limpiar,
  };
}
