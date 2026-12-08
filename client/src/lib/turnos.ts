import type {
  EstadoTurno,
  MotivoBajaTurno,
  MotivoOmitidoTanda,
  TurnoListado,
} from '@/types/turno';

export const ZONA_HORARIA = 'America/Argentina/Buenos_Aires';

export const ETIQUETAS_ESTADO_TURNO: Record<EstadoTurno, string> = {
  inactivo: 'Inactivo',
  disponible: 'Disponible',
  solicitado: 'Solicitado',
  en_espera: 'En espera',
  en_atencion: 'En atención',
  atendido: 'Atendido',
  cancelado: 'Cancelado',
  ausente: 'Ausente',
};

export const ETIQUETAS_MOTIVO_OMITIDO: Record<MotivoOmitidoTanda, string> = {
  medico: 'El médico ya tenía un turno en ese horario.',
  consultorio: 'El consultorio ya estaba ocupado.',
  pasado: 'El horario ya pasó.',
};

export const ETIQUETAS_MOTIVO_BAJA: Record<MotivoBajaTurno, string> = {
  no_encontrado: 'El turno no existe o no pertenece al hospital.',
  estado_no_habilitado:
    'Solo se pueden dar de baja turnos disponibles o solicitados.',
};

/** Nombres de mes en espanol, en el orden de `Date.getMonth() + 1`. */
export const NOMBRES_MES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

/**
 * Estados sobre los que se admite la baja multiple, el cambio de consultorio y
 * la seleccion en el calendario. `inactivo` entra: una tanda sin publicar
 * tambien se puede corregir o descartar.
 */
export const ESTADOS_BAJA_TURNO: readonly EstadoTurno[] = [
  'inactivo',
  'disponible',
  'solicitado',
];

export function puedeDarseDeBaja(estado: EstadoTurno | null): boolean {
  return estado !== null && ESTADOS_BAJA_TURNO.includes(estado);
}

/** Solo los turnos inactivos se pueden publicar. */
export function puedePublicarse(estado: EstadoTurno | null): boolean {
  return estado === 'inactivo';
}

/** `09:00:00` → `09:00`. */
export function formatearHora(hora: string): string {
  return hora.slice(0, 5);
}

/** Rango legible para una tarjeta de turno. */
export function rangoHorario(inicio: string, fin: string): string {
  return `${formatearHora(inicio)}–${formatearHora(fin)}`;
}

/** Clases del chip de estado, alineadas con la paleta del dashboard. */
export function estiloEstadoTurno(estado: EstadoTurno | null): string {
  switch (estado) {
    case 'inactivo':
      return 'bg-zinc-100 text-zinc-600';
    case 'disponible':
      return 'bg-emerald-50 text-emerald-700';
    case 'solicitado':
      return 'bg-sky-50 text-sky-700';
    case 'en_espera':
      return 'bg-amber-50 text-amber-800';
    case 'en_atencion':
      return 'bg-violet-50 text-violet-700';
    case 'atendido':
      return 'bg-slate-100 text-slate-700';
    case 'cancelado':
      return 'bg-red-50 text-red-700';
    case 'ausente':
      return 'bg-orange-50 text-orange-700';
    default:
      return 'bg-slate-100 text-slate-600';
  }
}

export function etiquetaEstadoTurno(estado: EstadoTurno | null): string {
  return estado ? ETIQUETAS_ESTADO_TURNO[estado] : 'Sin estado';
}

/** Opcion de los filtros del portal del paciente. */
export type OpcionTurno = {
  id: string;
  nombre: string;
  /** Solo en hospitales: URL opaca del logo. */
  logoUrl?: string | null;
};

export type GrupoTurnosPorFecha = {
  fecha: string;
  turnos: TurnoListado[];
};

export type GrupoTurnosProfesional = {
  idPersona: string;
  medicoNombre: string;
  medicoApellido: string;
  turnos: TurnoListado[];
};

function ordenarOpciones(opciones: OpcionTurno[]): OpcionTurno[] {
  return [...opciones].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Especialidades con turnos en el conjunto consultado, ordenadas por nombre. */
export function opcionesEspecialidades(turnos: TurnoListado[]): OpcionTurno[] {
  const porId = new Map<string, string>();
  for (const turno of turnos) {
    if (!porId.has(turno.idEspecialidad)) {
      porId.set(turno.idEspecialidad, turno.especialidadNombre);
    }
  }
  return ordenarOpciones([...porId].map(([id, nombre]) => ({ id, nombre })));
}

/**
 * Hospitales que tienen turnos para la especialidad elegida. Sin especialidad
 * devuelve todos los hospitales del conjunto consultado.
 */
export function opcionesHospitales(
  turnos: TurnoListado[],
  idEspecialidad = '',
): OpcionTurno[] {
  const porId = new Map<string, { nombre: string; logoUrl: string | null }>();
  for (const turno of turnos) {
    if (idEspecialidad && turno.idEspecialidad !== idEspecialidad) continue;
    if (!porId.has(turno.idHospital)) {
      porId.set(turno.idHospital, {
        nombre: turno.hospitalNombre,
        logoUrl: turno.hospitalLogoUrl,
      });
    }
  }
  return ordenarOpciones(
    [...porId].map(([id, datos]) => ({
      id,
      nombre: datos.nombre,
      logoUrl: datos.logoUrl,
    })),
  );
}

/**
 * Agrupa por día (`AAAA-MM-DD`) en orden cronológico. Dentro de cada día los
 * turnos quedan ordenados por hora de inicio. El server ya devuelve el listado
 * ordenado, pero se reordena para que el agrupado no dependa de eso.
 */
export function agruparTurnosPorFecha(
  turnos: TurnoListado[],
): GrupoTurnosPorFecha[] {
  const grupos = new Map<string, TurnoListado[]>();
  for (const turno of turnos) {
    const grupo = grupos.get(turno.fecha);
    if (grupo) {
      grupo.push(turno);
    } else {
      grupos.set(turno.fecha, [turno]);
    }
  }

  return [...grupos.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([fecha, delDia]) => ({
      fecha,
      turnos: [...delDia].sort((a, b) =>
        a.horaInicio.localeCompare(b.horaInicio),
      ),
    }));
}

/**
 * Agrupa por profesional y ordena los grupos de forma pseudoaleatoria a partir
 * de `semilla`. La semilla cambia al elegir un día, así que la misma fecha
 * puede mostrar los profesionales en otro orden. Dentro de cada grupo los
 * turnos quedan ordenados por hora.
 */
export function agruparTurnosPorProfesional(
  turnos: TurnoListado[],
  semilla = 0,
): GrupoTurnosProfesional[] {
  const grupos = new Map<string, GrupoTurnosProfesional>();
  for (const turno of turnos) {
    const grupo = grupos.get(turno.idPersona);
    if (grupo) {
      grupo.turnos.push(turno);
    } else {
      grupos.set(turno.idPersona, {
        idPersona: turno.idPersona,
        medicoNombre: turno.medicoNombre,
        medicoApellido: turno.medicoApellido,
        turnos: [turno],
      });
    }
  }

  return [...grupos.values()]
    .sort(
      (a, b) =>
        claveOrdenProfesional(a.idPersona, semilla) -
        claveOrdenProfesional(b.idPersona, semilla),
    )
    .map((grupo) => ({
      ...grupo,
      turnos: [...grupo.turnos].sort((a, b) =>
        a.horaInicio.localeCompare(b.horaInicio),
      ),
    }));
}

/** Hash estable de `semilla + idPersona` para ordenar grupos al azar. */
function claveOrdenProfesional(idPersona: string, semilla: number): number {
  const texto = `${semilla}:${idPersona}`;
  let hash = 2166136261;
  for (let indice = 0; indice < texto.length; indice += 1) {
    hash ^= texto.charCodeAt(indice);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function partesDeFecha(fecha: string): [number, number, number] {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return [anio, mes, dia];
}

/** Fecha ISO (`AAAA-MM-DD`) como `Date` local, sin corrimiento por UTC. */
export function fechaLocal(fecha: string): Date {
  const [anio, mes, dia] = partesDeFecha(fecha);
  return new Date(anio, mes - 1, dia);
}

function fechaIsoLocal(fecha: Date): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Fecha de hoy en GMT-3. El calendario y las validaciones del server usan la
 * misma zona, asi que el default no depende de la zona del navegador.
 */
export function hoyGmt3(ahora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(ahora);

  const valor = (tipo: string) =>
    partes.find((parte) => parte.type === tipo)?.value ?? '';

  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

export function sumarDias(fecha: string, dias: number): string {
  const resultado = fechaLocal(fecha);
  resultado.setDate(resultado.getDate() + dias);
  return fechaIsoLocal(resultado);
}

/** Cantidad de dias inclusivos del rango; `0` si la fecha es invalida. */
export function contarDias(desde: string, hasta: string): number {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(desde) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(hasta)
  ) {
    return 0;
  }
  const inicio = fechaLocal(desde);
  const fin = fechaLocal(hasta);
  if (fin < inicio) return 0;
  const milisegundos = fin.getTime() - inicio.getTime();
  return Math.round(milisegundos / 86_400_000) + 1;
}

/** Dias ISO (`AAAA-MM-DD`) del rango, con tope defensivo. */
export function generarRango(
  desde: string,
  hasta: string,
  maximo = 31,
): string[] {
  const dias: string[] = [];
  if (contarDias(desde, hasta) === 0) return dias;

  let actual = desde;
  while (actual <= hasta && dias.length < maximo) {
    dias.push(actual);
    actual = sumarDias(actual, 1);
  }
  return dias;
}

type RangoMes = {
  /** Primer dia del mes (`AAAA-MM-DD`). */
  desde: string;
  /** Ultimo dia del mes (`AAAA-MM-DD`). */
  hasta: string;
};

/** Rango ISO completo del mes calendario. `mes` va de 1 a 12. */
export function rangoMes(anio: number, mes: number): RangoMes {
  const mesIso = String(mes).padStart(2, '0');
  const ultimoDia = new Date(anio, mes, 0).getDate();
  return {
    desde: `${anio}-${mesIso}-01`,
    hasta: `${anio}-${mesIso}-${String(ultimoDia).padStart(2, '0')}`,
  };
}

/** Dias ISO del mes calendario, en orden. `mes` va de 1 a 12. */
export function diasDelMes(anio: number, mes: number): string[] {
  const { desde, hasta } = rangoMes(anio, mes);
  return generarRango(desde, hasta, 31);
}

/**
 * Filas semanales (lunes a domingo) que ocupa el mes en el calendario.
 * `mes` va de 1 a 12.
 */
export function filasDelMes(anio: number, mes: number): number {
  const primerDia = new Date(anio, mes - 1, 1);
  // La grilla arranca el lunes: `getDay()` devuelve 0 para domingo.
  const desplazamiento = (primerDia.getDay() + 6) % 7;
  return Math.ceil((desplazamiento + diasDelMes(anio, mes).length) / 7);
}

/** Dia de la semana ISO: 1 = lunes ... 7 = domingo. */
export function diaSemanaIso(fecha: string): number {
  const dia = fechaLocal(fecha).getDay();
  return dia === 0 ? 7 : dia;
}

export function formatearFechaCorta(fecha: string): string {
  const texto = new Intl.DateTimeFormat('es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(fechaLocal(fecha));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function formatearFechaLarga(fecha: string): string {
  const texto = new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(fechaLocal(fecha));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const ETIQUETAS_DIA_SEMANA: { value: number; label: string }[] = [
  { value: 1, label: 'Lun' },
  { value: 2, label: 'Mar' },
  { value: 3, label: 'Mié' },
  { value: 4, label: 'Jue' },
  { value: 5, label: 'Vie' },
  { value: 6, label: 'Sáb' },
  { value: 7, label: 'Dom' },
];

export function minutosDeHora(hora: string): number {
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

export function duracionFranjaMinutos(inicio: string, fin: string): number {
  return minutosDeHora(fin) - minutosDeHora(inicio);
}

/** Duraciones de turno que ofrece el alta de tandas. */
export const DURACIONES_TURNO_MINUTOS = [
  10, 15, 20, 30, 45, 60, 90, 120,
] as const;

/**
 * Normaliza una hora escrita a mano a `HH:MM`. Acepta `9:00` y `09:00`; devuelve
 * `null` si la hora no existe. El input del formulario usa esto para mostrar
 * siempre el formato de 24 horas.
 */
export function normalizarHora(hora: string): string | null {
  const coincidencia = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!coincidencia) return null;

  const horas = Number(coincidencia[1]);
  const minutos = Number(coincidencia[2]);
  if (horas > 23 || minutos > 59) return null;

  return `${String(horas).padStart(2, '0')}:${String(minutos).padStart(2, '0')}`;
}

/**
 * Suma minutos a una hora `HH:MM`. Devuelve `null` si el resultado llega a las
 * 24:00 o las supera, porque la hora de fin tiene que existir dentro del día.
 */
export function sumarMinutosAHora(
  hora: string,
  minutos: number,
): string | null {
  const total = minutosDeHora(hora) + minutos;
  if (!Number.isInteger(total) || total < 0 || total >= 24 * 60) return null;

  const horas = Math.floor(total / 60);
  const resto = total % 60;
  return `${String(horas).padStart(2, '0')}:${String(resto).padStart(2, '0')}`;
}

/**
 * `true` si el instante del turno (GMT-3) ya paso. Se usa para anticipar los
 * slots que el server va a omitir con motivo `pasado`.
 */
export function turnoEnPasado(
  fecha: string,
  hora: string,
  ahora: Date = new Date(),
): boolean {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(ahora);

  const valor = (tipo: string) =>
    partes.find((parte) => parte.type === tipo)?.value ?? '';

  const fechaHoy = `${valor('year')}-${valor('month')}-${valor('day')}`;
  const horaAhora = `${valor('hour')}:${valor('minute')}`;

  if (fecha !== fechaHoy) return fecha < fechaHoy;
  // `<=` iguala al server (`esPasado`): un turno que arranca en este mismo
  // minuto ya no se puede solicitar.
  return hora.slice(0, 5) <= horaAhora;
}

/**
 * Instante UTC que corresponde a una fecha (`AAAA-MM-DD`) y una hora (`HH:MM`)
 * locales en GMT-3. Espeja `instanteGmt3` del server para alinear las
 * validaciones de recepcion.
 */
export function instanteGmt3(fecha: string, hora: string): Date {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const [horas, minutos] = hora.slice(0, 5).split(':').map(Number);
  const utc =
    Date.UTC(anio, mes - 1, dia, 0, 0) + (horas * 60 + minutos) * 60_000;
  // Local = UTC + offset (-180) => UTC = local + 180 minutos.
  return new Date(utc + 3 * 60 * 60_000);
}

/**
 * `true` si `ahora` quedo fuera de la ventana de tolerancia para recepcionar un
 * turno. La ventana arranca en el horario del turno (GMT-3) y dura
 * `minutosTolerancia`; llegar antes nunca es un problema. Espeja el server.
 */
export function superaTolerancia(
  fecha: string,
  hora: string,
  minutosTolerancia: number,
  ahora: Date = new Date(),
): boolean {
  const inicio = instanteGmt3(fecha, hora).getTime();
  const tolerancia = Math.max(0, minutosTolerancia) * 60_000;
  return ahora.getTime() > inicio + tolerancia;
}

/** `true` si el turno todavía está dentro de la ventana de recepción. */
export function esRecepcionable(
  fecha: string,
  hora: string,
  minutosTolerancia: number,
  ahora: Date = new Date(),
): boolean {
  return !superaTolerancia(fecha, hora, minutosTolerancia, ahora);
}
