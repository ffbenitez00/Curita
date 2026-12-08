import { Button, Spinner, TextArea } from '@heroui/react';
import { CircleHelp, Minus, Sparkles, Trash2 } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { Link, useNavigate } from 'react-router';

import { FormField } from '@/components/ui/FormField';
import { Markdown } from '@/components/ui/Markdown';
import {
  useFormularioIAActivo,
  useIaFormulariosContext,
} from '@/context/ia-formularios';
import { extraerValoresMensaje, validarValorCampo } from '@/lib/ia-formularios';
import type {
  CampoFormularioIA,
  EstadoFormularioIA,
  FormularioIA,
  FormularioSugeridoIA,
  MensajeChatIA,
  RespuestaAsistente,
  RutaIA,
} from '@/types/ia';

type Props = {
  isOpen: boolean;
  onOpenChange: (abierto: boolean) => void;
  /** Nombre de pila de la persona autenticada, para el saludo inicial. */
  nombre: string;
  /** Catálogo devuelto por el servidor, ya filtrado por permisos. */
  rutas: RutaIA[];
  respuesta: RespuestaAsistente | null;
  historial: MensajeChatIA[];
  error: string | null;
  isLoading: boolean;
  onConsultar: (
    pregunta: string,
    formularioId?: string,
    campoPendiente?: string,
    camposPendientes?: string[],
    estadoFormulario?: EstadoFormularioIA,
  ) => void;
  onLimpiarHistorial: () => void;
};

type Validacion = { aplicados: string[]; rechazados: string[] };

function revisarCampos(
  respuesta: RespuestaAsistente,
  campos: readonly CampoFormularioIA[],
): {
  valores: Record<string, string>;
  aplicados: string[];
  rechazados: string[];
} {
  const valores: Record<string, string> = {};
  const aplicados: string[] = [];
  const rechazados: string[] = [];

  for (const campo of respuesta.campos) {
    const descriptor = campos.find((item) => item.nombre === campo.nombre);
    if (!descriptor) continue;
    const resultado = validarValorCampo(descriptor, campo.valor);
    if (!resultado.ok) {
      rechazados.push(resultado.error);
    } else if (resultado.valor.length > 0) {
      valores[campo.nombre] = resultado.valor;
      aplicados.push(descriptor.etiqueta);
    }
  }
  return { valores, aplicados, rechazados };
}

const CLASE_ACCESO =
  'rounded-md bg-primary-lighter px-2 py-1 text-xs font-medium text-primary-dark transition-colors hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none';

/** Etiquetas de campos que el formulario exige pero el catálogo no declara. */
const ETIQUETAS_EXTRA: Record<string, string> = {
  password: 'Contraseña',
  passwordConfirmacion: 'Confirmación de contraseña',
  idFarmaco: 'Fármaco',
  idPersonaMedico: 'Profesional',
  idPaciente: 'Paciente',
};

function etiquetaDeCampo(
  nombre: string,
  campos: readonly CampoFormularioIA[],
): string {
  return (
    campos.find((campo) => campo.nombre === nombre)?.etiqueta ??
    ETIQUETAS_EXTRA[nombre] ??
    nombre
  );
}

/** Botones de cada respuesta: enlaces validados y, si aplica, carga guiada. */
function Accesos({
  ids,
  rutas,
  formulario,
  formularios,
  onCargaGuiada,
}: {
  ids: readonly string[];
  rutas: RutaIA[];
  formulario?: FormularioSugeridoIA;
  formularios: FormularioIA[];
  onCargaGuiada: (formulario: FormularioSugeridoIA) => void;
}) {
  const porId = new Map(rutas.map((ruta) => [ruta.id, ruta]));
  const guiada =
    formulario &&
    (formularios.some((item) => item.id === formulario.id) ||
      porId.has(formulario.ruta))
      ? formulario
      : undefined;
  const visibles = Array.from(
    new Set(guiada && !ids.includes(guiada.ruta) ? [...ids, guiada.ruta] : ids),
  )
    .map((id) => {
      const ruta = porId.get(id);
      // La carga guiada trae su propia ruta validada: no depende de que el
      // catálogo (`GET /ia/rutas`) ya haya terminado de cargar.
      if (!ruta && guiada && id === guiada.ruta) {
        return {
          id: guiada.ruta,
          titulo: guiada.titulo,
          descripcion: '',
          permiso: null,
          roles: null,
        } satisfies RutaIA;
      }
      return ruta;
    })
    .filter((ruta): ruta is RutaIA => Boolean(ruta));

  if (visibles.length === 0) return null;

  return (
    <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border/60 pt-2">
      {visibles.map((ruta) =>
        guiada && ruta.id === guiada.ruta ? (
          <button
            key={ruta.id}
            type="button"
            onClick={() => onCargaGuiada(guiada)}
            title={`Abrir ${guiada.titulo} en su pantalla`}
            className={CLASE_ACCESO}
          >
            Cargar {guiada.titulo}
          </button>
        ) : (
          <Link
            key={ruta.id}
            to={ruta.id}
            className={CLASE_ACCESO}
            title={ruta.descripcion}
          >
            Ir a {ruta.titulo}
          </Link>
        ),
      )}
    </div>
  );
}

/**
 * Widget flotante del asistente global. No es modal: no bloquea la vista ni
 * roba el foco del formulario. Puede usarse con un modal abierto; el
 * autocompletado solo se activa cuando hay un formulario registrado.
 */
export function AsistenteIA({
  isOpen,
  onOpenChange,
  nombre,
  rutas,
  respuesta,
  historial,
  error,
  isLoading,
  onConsultar,
  onLimpiarHistorial,
}: Props) {
  const [pregunta, setPregunta] = useState('');
  const [cargaPendiente, setCargaPendiente] = useState<string | null>(null);
  // Aviso local al abrir un formulario desde el botón: qué datos va a pedir.
  // No es un mensaje del chat ni dispara una consulta al servidor.
  const [avisoCarga, setAvisoCarga] = useState<{
    titulo: string;
    datos: string[];
  } | null>(null);
  const [mostrarAyuda, setMostrarAyuda] = useState(false);
  // La sugerencia rota por uso, no por mensajes: al limpiar el historial se
  // sigue mostrando una opción distinta de las que ya se usaron.
  const [usosChat, setUsosChat] = useState(0);
  const ultimaRespuesta = useRef<RespuestaAsistente | null>(null);
  // Valores ya escritos por el chat en este formulario. Evita volver a aplicar
  // un dato que el usuario dio antes, incluso si vienen varios en un mensaje.
  const valoresChat = useRef<{
    id: string | null;
    valores: Record<string, string>;
  }>({ id: null, valores: {} });
  const finHistorial = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const formulario = useFormularioIAActivo();
  const { formularios, iniciarCargaGuiada } = useIaFormulariosContext();

  const formularioListo =
    formulario?.descriptor &&
    (!cargaPendiente || cargaPendiente === formulario.descriptor.id)
      ? formulario
      : null;

  // `estado()` se relee en cada render: el provider avisa cuando el formulario
  // cambia. El estado es solo un dato para el resumen y la verificación; la
  // habilitación de la confirmación está acá, no en el modelo.
  const estadoFormulario = formularioListo?.interaccion?.estado() ?? null;
  const accionesFormulario = estadoFormulario?.accionesDisponibles ?? [];
  const faltanFormulario = (estadoFormulario?.faltan ?? []).map((nombre) =>
    etiquetaDeCampo(nombre, formularioListo?.descriptor?.campos ?? []),
  );
  const resumen = (formularioListo?.descriptor?.campos ?? []).flatMap(
    (campo) => {
      const valor = (estadoFormulario?.valores[campo.nombre] ?? '').trim();
      return valor.length > 0 ? [{ etiqueta: campo.etiqueta, valor }] : [];
    },
  );
  const puedeConfirmar = Boolean(
    respuesta &&
    formularioListo?.interaccion &&
    accionesFormulario.includes('confirmar') &&
    faltanFormulario.length === 0 &&
    !isLoading,
  );

  const idFormulario = formularioListo?.descriptor?.id ?? null;
  useEffect(() => {
    if (valoresChat.current.id !== idFormulario || historial.length === 0) {
      valoresChat.current = { id: idFormulario, valores: {} };
    }
  }, [idFormulario, historial.length]);

  // Las pistas salen del historial que envió el servidor: el cliente solo las
  // usa como contexto y el servidor las valida contra el catálogo.
  const camposPendientes = useMemo(
    () =>
      [...historial].reverse().find((mensaje) => mensaje.rol === 'asistente')
        ?.faltan ?? [],
    [historial],
  );
  const campoPendiente = camposPendientes[0] ?? null;

  // Sugerencias derivadas del catálogo filtrado por el servidor: cambian en
  // cada consulta y nunca proponen una acción que el rol activo no puede hacer.
  const sugerencias = useMemo(() => {
    const opciones = [
      ...formularios.map(
        (formulario) => `Pedime los datos para: ${formulario.titulo}`,
      ),
      ...rutas
        .filter(
          (ruta) =>
            ruta.id !== '/dashboard' && ruta.id !== '/dashboard/configuracion',
        )
        .map((ruta) => `¿Cómo uso ${ruta.titulo}?`),
    ];
    return opciones.slice(0, 10);
  }, [formularios, rutas]);
  // Las sugerencias solo se usan con el chat vacío. En cuanto el asistente
  // pide un dato, el ghost text pasa a mostrar ese pedido.
  const sugerencia =
    historial.length === 0 && sugerencias.length > 0
      ? sugerencias[usosChat % sugerencias.length]
      : null;
  const datoPedido = camposPendientes.slice(0, 3).join(', ');
  const placeholder =
    datoPedido.length > 0
      ? `Ingresá ${datoPedido}${camposPendientes.length > 3 ? ', …' : ''}`
      : (sugerencia ?? 'Escribí tu consulta…');

  const validacion = useMemo<Validacion | null>(() => {
    if (!respuesta || !formularioListo?.descriptor) return null;
    const { aplicados, rechazados } = revisarCampos(
      respuesta,
      formularioListo.descriptor.campos,
    );
    if (aplicados.length === 0 && rechazados.length === 0) return null;
    return { aplicados, rechazados };
  }, [formularioListo, respuesta]);

  // Aplica los campos una sola vez por respuesta. Los valores inválidos se
  // explican y nunca se escriben en el formulario.
  useEffect(() => {
    if (!respuesta || respuesta === ultimaRespuesta.current) return;
    ultimaRespuesta.current = respuesta;
    if (!formularioListo?.descriptor) return;
    const { valores } = revisarCampos(
      respuesta,
      formularioListo.descriptor.campos,
    );
    if (Object.keys(valores).length > 0) {
      formularioListo.aplicar(valores);
      valoresChat.current = {
        id: formularioListo.descriptor.id,
        valores: { ...valoresChat.current.valores, ...valores },
      };
    }

    // Solo acciones intermedias decididas por el servidor y declaradas por el
    // formulario. `confirmar` nunca se ejecuta solo: requiere el clic del
    // usuario en el botón de confirmación.
    const interaccion = formularioListo.interaccion;
    const accion = respuesta.accion;
    if (accion && accion !== 'confirmar' && interaccion) {
      // Se espera al commit del estado para que la verificación lea el
      // documento recién aplicado, sin inventar ni duplicar la llamada.
      window.setTimeout(() => {
        const disponibles = interaccion.estado().accionesDisponibles;
        if (disponibles.includes(accion)) void interaccion.ejecutar(accion);
      }, 0);
    }
  }, [formularioListo, respuesta]);

  useEffect(() => {
    if (isOpen) finHistorial.current?.scrollIntoView({ block: 'nearest' });
  }, [historial, isLoading, isOpen]);

  const enviar = (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const texto = pregunta.trim();
    if (texto.length < 3 || isLoading) return;
    setUsosChat((usos) => usos + 1);

    const descriptor = formularioListo?.descriptor;
    let estadoParaEnvio = formularioListo?.interaccion?.estado();
    // Avance automático: llegan uno o varios datos juntos, incluso antes de
    // que el asistente los pida. Solo se escriben los que pasan las reglas del
    // formulario; nunca se dispara una carga ni un guardado.
    if (descriptor) {
      const { valores } = extraerValoresMensaje({
        mensaje: texto,
        campos: descriptor.campos,
        valoresActuales:
          valoresChat.current.id === descriptor.id
            ? valoresChat.current.valores
            : {},
        campoPendiente,
      });
      if (Object.keys(valores).length > 0) {
        formularioListo?.aplicar(valores);
        valoresChat.current = {
          id: descriptor.id,
          valores: { ...valoresChat.current.valores, ...valores },
        };
        if (estadoParaEnvio) {
          // Se informan también los valores de este mensaje: el estado real
          // todavía no se confirmó en el formulario al momento de consultar.
          estadoParaEnvio = {
            ...estadoParaEnvio,
            valores: { ...estadoParaEnvio.valores, ...valores },
            faltan: estadoParaEnvio.faltan.filter(
              (campo) => valores[campo] === undefined,
            ),
          };
        }
      }
    }

    setCargaPendiente(null);
    setAvisoCarga(null);
    onConsultar(
      texto,
      descriptor?.id,
      campoPendiente ?? undefined,
      camposPendientes,
      estadoParaEnvio,
    );
    setPregunta('');
  };

  /**
   * La carga guiada solo abre el formulario en su pantalla. Antes de navegar se
   * indica en el chat qué datos obligatorios va a pedir; no se envía ninguna
   * pregunta nueva al modelo.
   */
  const cargar = (sugerido: FormularioSugeridoIA) => {
    const descriptor =
      formularios.find((item) => item.id === sugerido.id) ??
      (respuesta?.formularioSugerido?.id === sugerido.id
        ? respuesta.formularioSugerido
        : null);
    const datos = (descriptor?.campos ?? [])
      .filter((campo) => campo.requerido)
      .map((campo) => campo.etiqueta);

    setAvisoCarga({ titulo: sugerido.titulo, datos });
    setUsosChat((usos) => usos + 1);
    navigate(sugerido.ruta);
    iniciarCargaGuiada(sugerido);
  };

  // Estos atributos mantienen el widget utilizable mientras hay un modal de
  // React Aria abierto (no lo marca como "fuera" ni lo vuelve inerte) y evitan
  // que un clic en el chat cierre el modal por ser considerado exterior.
  const enModal = {
    'data-react-aria-top-layer': '',
    // HeroUI/RAC portalean los modales en `--z-index-overlay` (100000). El
    // chat tiene que quedar por encima para poder usarse con el formulario
    // abierto; el fallback cubre entornos sin los estilos de HeroUI.
    style: { zIndex: 'calc(var(--z-index-overlay, 100000) + 2)' },
    onPointerDown: (evento: PointerEvent) => evento.stopPropagation(),
    onClick: (evento: MouseEvent) => evento.stopPropagation(),
  };

  if (!isOpen) {
    return (
      <div {...enModal} className="fixed right-4 bottom-4 print:hidden">
        <button
          type="button"
          onClick={() => onOpenChange(true)}
          aria-label="Abrir asistente de Curita"
          title="Asistente de Curita"
          className="inline-flex items-center gap-2 rounded-full bg-primary-dark px-4 py-3 text-sm font-medium text-pure-white shadow-lg transition-colors hover:bg-darkest-primary focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <Sparkles className="size-5" aria-hidden="true" />
          Asistente
        </button>
      </div>
    );
  }

  return (
    <section
      {...enModal}
      aria-label="Asistente de Curita"
      className="fixed right-4 bottom-4 flex max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-border bg-pure-white shadow-xl print:hidden"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-border bg-primary-lighter/60 px-4 py-3">
        <Sparkles
          className="size-5 shrink-0 text-primary-dark"
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-darkest-primary">
            Asistente de Curita
          </h2>
          <p className="truncate text-xs text-primary-dark/70">
            {formulario?.descriptor
              ? `Completando: ${formulario.descriptor.titulo}`
              : 'Explicaciones, accesos y cargas guiadas'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMostrarAyuda((visible) => !visible)}
          aria-label="Ayuda del asistente"
          aria-expanded={mostrarAyuda}
          title="Cómo usar el asistente"
          className="hover:bg-primary/20 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-primary-dark transition-colors focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none"
        >
          <CircleHelp className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onLimpiarHistorial}
          aria-label="Borrar historial del asistente"
          title="Borrar historial"
          className="hover:bg-primary/20 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-primary-dark transition-colors focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          aria-label="Minimizar asistente"
          title="Minimizar"
          className="hover:bg-primary/20 inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-primary-dark transition-colors focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none"
        >
          <Minus className="size-4" aria-hidden="true" />
        </button>
      </header>

      {mostrarAyuda ? (
        <div
          role="note"
          aria-label="Ayuda del asistente"
          className="border-primary/30 relative mx-4 mt-3 rounded-lg border bg-primary-lighter/70 p-3 text-xs text-primary-dark/90"
        >
          <span
            aria-hidden="true"
            className="border-primary/30 absolute -top-1.5 right-22 size-3 rotate-45 border-t border-l bg-primary-lighter"
          />
          <p className="font-semibold text-darkest-primary">
            Cómo usar el asistente
          </p>
          <ul className="mt-1 list-inside list-disc space-y-1">
            <li>Preguntá dónde está una función o cómo se usa.</li>
            <li>
              Pedí «cargar un paciente» (u otro formulario) y usá el botón
              <strong> Cargar …</strong>: abre la pantalla del formulario y te
              dice qué datos necesita.
            </li>
            <li>
              Con el formulario abierto, podés pasar los datos juntos (por
              ejemplo «Juan, Pérez, 12345678» o «Documento: 123, Nombre: Juan»):
              se validan y se escriben solos. Si falta algo, te lo pregunto.
            </li>
            <li>
              Si el formulario lo pide, verifico el documento y completo los
              pasos con lo que me vayas pasando. Al final te muestro un resumen:
              el alta la confirmás vos con «Sí, confirmar y guardar».
            </li>
            <li>
              No doy consejos clínicos, no elijo pacientes ni fármacos y no
              guardo datos por vos.
            </li>
          </ul>
        </div>
      ) : null}

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-sm">
        {historial.length === 0 && !isLoading ? (
          <div className="mr-auto max-w-[95%] rounded-lg border border-border bg-pale-grey/50 px-3 py-2 text-primary-dark/90">
            <p className="font-medium text-darkest-primary">Hola {nombre}!</p>
            <p className="mt-1 text-xs text-primary-dark/70">
              Preguntame cómo usar el sistema o pedime que abra un formulario.
            </p>
          </div>
        ) : null}
        {sugerencia && !isLoading ? (
          <button
            type="button"
            onClick={() => setPregunta(sugerencia)}
            className="border-primary/40 w-full rounded-lg border border-dashed px-3 py-2 text-left text-xs text-primary-dark transition-colors hover:bg-primary-lighter/60 focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:outline-none"
          >
            <span className="font-medium">Probá: </span>
            {sugerencia}
          </button>
        ) : null}
        {avisoCarga ? (
          <div className="mr-auto max-w-[95%] rounded-lg border border-border bg-pale-grey/50 px-3 py-2 text-primary-dark/90">
            <p>
              Para cargar <strong>{avisoCarga.titulo}</strong>{' '}
              {avisoCarga.datos.length > 0
                ? `necesito: ${avisoCarga.datos.join(', ')}.`
                : 'no hay datos obligatorios.'}
            </p>
            <p className="mt-1 text-xs text-primary-dark/70">
              Abrí el formulario y pasame los datos por chat si querés que te
              ayude a completarlo.
            </p>
          </div>
        ) : null}
        {historial.map((mensaje) => (
          <div
            key={mensaje.id}
            className={
              mensaje.rol === 'usuario'
                ? 'ml-auto max-w-[85%] rounded-lg bg-primary-dark px-3 py-2 text-pure-white'
                : 'mr-auto max-w-[95%] rounded-lg border border-border bg-pale-grey/50 px-3 py-2 text-primary-dark/90'
            }
          >
            {mensaje.rol === 'usuario' ? (
              <p className="break-words whitespace-pre-wrap">
                {mensaje.contenido}
              </p>
            ) : (
              <>
                <Markdown contenido={mensaje.contenido} rutas={rutas} />
                <Accesos
                  ids={mensaje.rutas ?? []}
                  rutas={rutas}
                  formulario={mensaje.formulario}
                  formularios={formularios}
                  onCargaGuiada={cargar}
                />
              </>
            )}
          </div>
        ))}
        {isLoading ? (
          <p
            role="status"
            className="flex items-center gap-2 text-xs text-primary-dark/70"
          >
            <Spinner /> Generando respuesta…
          </p>
        ) : null}
        <div ref={finHistorial} />
      </div>

      {respuesta?.faltan.length ? (
        <p className="border-t border-border px-4 py-2 text-xs text-primary-dark/70">
          Faltan: {respuesta.faltan.join(', ')}.
        </p>
      ) : null}

      {validacion ? (
        <div className="space-y-1 border-t border-border px-4 py-2 text-xs">
          {validacion.aplicados.length > 0 ? (
            <p className="text-green-700">
              Completé: {validacion.aplicados.join(', ')}.{' '}
              {respuesta?.faltan.length === 0
                ? 'Ya no faltan datos: revisá el formulario y confirmá manualmente con el botón «Alta» o «Confirmar».'
                : 'Revisá antes de guardar.'}
            </p>
          ) : null}
          {validacion.rechazados.map((mensaje) => (
            <p key={mensaje} role="alert" className="text-red-600">
              No completé {mensaje}
            </p>
          ))}
        </div>
      ) : null}

      {respuesta && formularioListo?.descriptor && resumen.length > 0 ? (
        <div className="space-y-1 border-t border-border px-4 py-2 text-xs">
          <p className="font-medium text-darkest-primary">
            Resumen de {formularioListo.descriptor.titulo}
          </p>
          <dl className="max-h-32 space-y-0.5 overflow-y-auto">
            {resumen.map(({ etiqueta, valor }) => (
              <div key={etiqueta} className="flex justify-between gap-3">
                <dt className="shrink-0 text-primary-dark/70">{etiqueta}</dt>
                <dd
                  className="truncate text-right text-primary-dark"
                  title={valor}
                >
                  {valor}
                </dd>
              </div>
            ))}
          </dl>
          {(respuesta.normalizaciones ?? []).map((cambio) => (
            <p key={cambio.nombre} className="text-primary-dark/70">
              Ajusté {cambio.etiqueta}: «{cambio.original}» → «{cambio.valor}».
            </p>
          ))}
          {puedeConfirmar ? (
            <button
              type="button"
              onClick={() =>
                void formularioListo.interaccion?.ejecutar('confirmar')
              }
              className="mt-1 w-full rounded-md bg-primary-dark px-3 py-2 text-xs font-medium text-pure-white transition-colors hover:bg-darkest-primary focus-visible:ring-2 focus-visible:ring-primary-dark focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              Sí, confirmar y guardar
            </button>
          ) : faltanFormulario.length > 0 && respuesta.faltan.length === 0 ? (
            <p className="text-primary-dark/70">
              Para guardar falta completar en el formulario:{' '}
              {faltanFormulario.join(', ')}.
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="border-t border-border px-4 py-2 text-xs text-red-600"
        >
          {error}
        </p>
      ) : null}

      <form
        onSubmit={enviar}
        className="shrink-0 space-y-2 border-t border-border p-3"
      >
        <FormField
          name="pregunta-asistente"
          label="Consulta"
          errorMessage={undefined}
        >
          <TextArea
            value={pregunta}
            onChange={(evento) => setPregunta(evento.target.value)}
            onKeyDown={(evento) => {
              // Enter envía; Shift+Enter conserva el salto de línea.
              if (evento.key === 'Enter' && !evento.shiftKey) {
                evento.preventDefault();
                evento.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={placeholder}
            maxLength={1000}
            rows={2}
            disabled={isLoading}
            aria-label="Escribí tu consulta"
          />
        </FormField>
        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            isDisabled={pregunta.trim().length < 3 || isLoading}
          >
            {isLoading ? <Spinner /> : 'Enviar'}
          </Button>
        </div>
      </form>
    </section>
  );
}
