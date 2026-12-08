import express from 'express';
import request, { type Test } from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { createApp } from '../src/app.js';
import type {
  ActorDependencies,
  PermisoDependencies,
} from '../src/middleware/authorize.js';
import {
  createRequireActor,
  createRequirePermiso,
  createRequirePermisosActivos,
} from '../src/middleware/authorize.js';
import { AppError } from '../src/lib/http-error.js';
import type { AuditoriaService } from '../src/modules/auditoria/auditoria.service.js';
import { createAsistenteService } from '../src/modules/ia/asistente.service.js';
import { historialOpcionesBody } from '../src/modules/historial/historial.dependencies.js';
import type { HistorialPaciente } from '../src/modules/historial/historial.repository.js';
import { createRequireRolAsignadoIA } from '../src/modules/ia/ia.roles.middleware.js';
import { createIaService } from '../src/modules/ia/ia.service.js';
import { createImagenLoteService } from '../src/modules/ia/imagen-lote.service.js';
import {
  createPoliticaLimites,
  type LimitesIA,
} from '../src/modules/ia/politicas/limites.js';
import type { ProveedorIA, TareaIA } from '../src/modules/ia/proveedor.js';
import { mapearErrorGroq } from '../src/modules/ia/proveedores/groq.proveedor.js';
import { createRedaccionService } from '../src/modules/ia/redaccion.service.js';
import { createResumenService } from '../src/modules/ia/resumen.service.js';
import { loteOpciones } from '../src/modules/lote/lote.dependencies.js';
import type { PermisoRepository } from '../src/modules/permiso/permiso.repository.js';
import type { UsuarioRolRepository } from '../src/modules/usuario/usuarioRol.repository.js';

/**
 * Etapa 7: integracion entre features.
 *
 * Los servicios de IA son reales y comparten el Hub, pero el proveedor y los
 * repositorios son fake. Los middlewares de autorizacion tambien son los
 * reales: `createRequirePermiso`, `createRequirePermisosActivos`,
 * `createRequireRolAsignadoIA` y `createRequireActor` con la configuracion de
 * historial y lotes que corre en produccion. Asi una regresion de permisos,
 * aislamiento o redaccion se ve en el contrato HTTP, no solo en una funcion.
 */

const H1 = '11111111-1111-4111-8111-111111111111';
const H2 = '22222222-2222-4222-8222-222222222222';
const PACIENTE = '33333333-3333-4333-8333-333333333333';

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(24),
]);

const CAMPOS_IMAGEN = {
  gtin: '77900000000001',
  codigoLote: 'LOTE-25',
  cantidad: 120,
  fechaFabricacion: '2025-01-15',
  fechaVencimiento: '2027-01-15',
  nombreFarmaco: 'Ibuprofeno',
};

/**
 * Permisos equivalentes a los que siembra `ASIGNACIONES_ROL_SEED` para los
 * roles que intervienen en las features de IA.
 */
const PERMISOS: Record<string, string[]> = {
  SUPER_ADMIN: [
    'historial.ver',
    'turnos.atender',
    'lotes.recibir',
    'pacientes.ver',
    'farmacos.ver',
    'turnos.ver',
    'turnos.ver_todos',
    'recetas.ver',
    'recetas.ver_todos',
    'auditoria.ver',
  ],
  HOSPITAL_ADMIN: [
    'historial.ver',
    'lotes.recibir',
    'pacientes.ver',
    'farmacos.ver',
    'turnos.ver',
    'turnos.ver_todos',
    'auditoria.ver',
  ],
  MEDICO: [
    'historial.ver',
    'turnos.atender',
    'pacientes.ver',
    'recetas.emitir',
    'recetas.ver',
    'farmacos.ver',
  ],
  ENFERMERO: ['historial.ver', 'pacientes.ver'],
  FARMACEUTA: [
    'lotes.recibir',
    'pacientes.ver',
    'farmacos.ver',
    'recetas.ver',
    'recetas.ver_todos',
  ],
  RECEPCIONISTA: [
    'turnos.ver',
    'turnos.ver_todos',
    'turnos.recepcionar',
    'pacientes.ver',
  ],
  PACIENTE: ['historial.propio', 'turnos.solicitar', 'recetas.ver'],
};

type Asignacion = {
  idRol: string;
  rolNombre: string;
  idHospital: string | null;
};

function asignacion(rolNombre: string, idHospital: string | null): Asignacion {
  return {
    idRol: `r-${rolNombre.toLowerCase()}-${idHospital ?? 'global'}`,
    rolNombre,
    idHospital,
  };
}

/** Mismo formato que el header `X-Rol-Activo` del cliente. */
function headerVista(asignacionActiva: Asignacion): string {
  return `${asignacionActiva.idRol}:${asignacionActiva.idHospital ?? 'global'}`;
}

function contexto(asignaciones: Asignacion[], permisos = PERMISOS) {
  const usuarioRolRepository = {
    listarAsignacionesActivas: vi.fn().mockResolvedValue(asignaciones),
  } as unknown as Pick<UsuarioRolRepository, 'listarAsignacionesActivas'>;

  const permisoRepository = {
    listarNombresAgrupadosPorRol: vi.fn(async (idsRol: string[]) => {
      const mapa = new Map<string, string[]>();
      for (const idRol of idsRol) {
        const rol = asignaciones.find((item) => item.idRol === idRol);
        mapa.set(idRol, rol ? (permisos[rol.rolNombre] ?? []) : []);
      }
      return mapa;
    }),
  } as unknown as Pick<PermisoRepository, 'listarNombresAgrupadosPorRol'>;

  const usuarioRepository = {
    buscarActivoPorId: vi
      .fn()
      .mockResolvedValue({ id: 'u1', personaId: 'persona-1' }),
  };

  const actorDeps = {
    usuarioRolRepository,
    usuarioRepository,
    personaRepository: {},
    pacienteRepository: {},
  } as unknown as ActorDependencies;

  const permisoDeps: PermisoDependencies = {
    usuarioRolRepository,
    permisoRepository,
  };

  return { actorDeps, permisoDeps, usuarioRolRepository };
}

const HISTORIAL: HistorialPaciente = {
  alcance: 'clinico',
  paciente: {
    idPersona: PACIENTE,
    nombre: 'Ana',
    apellido: 'Pérez',
    numeroDocumento: 30111222,
    fechaNacimiento: '1980-05-10',
    sexo: 'Femenino',
    telefono: '1145550000',
    email: 'ana@example.com',
    domicilio: 'Calle Falsa 123',
    obraSocial: 'OSDE',
    fechaAltaPaciente: new Date('2024-01-01T00:00:00.000Z'),
  },
  turnos: [
    {
      id: 't1',
      fecha: '2026-05-01',
      horaInicio: '10:00:00',
      horaFin: '10:30:00',
      estado: 'atendido',
      hospital: { id: H1, nombre: 'Hospital Central' },
      medico: {
        nombre: 'Juan',
        apellido: 'Médico',
        numeroMatricula: '12345',
      },
      especialidadNombre: 'Clínica médica',
      consultorioNumero: 1,
      visitas: [
        {
          id: 'v1',
          fechaAlta: new Date('2026-05-01T13:00:00.000Z'),
          numeroEstadoTurno: 3,
          diagnostico: 'Asma persistente',
          observacion: 'DIAGNOSTICO-SECRETO en control.',
        },
      ],
    },
  ],
  condiciones: [
    {
      id: 'c1',
      nombre: 'Asma',
      tipo: 'crónica',
      descripcion: 'Diagnóstico previo',
      estudios: [],
    },
  ],
  estudios: [
    {
      id: 'e1',
      descripcion: 'Espirometría',
      fechaEstudio: '2026-04-20',
      observaciones: null,
      fechaAlta: new Date('2026-04-21T00:00:00.000Z'),
      estado: 'aceptado',
      cantidadAdjuntos: 1,
      hospitalNombre: 'Hospital Central',
      condiciones: [],
    },
  ],
  recetas: [
    {
      id: 'r1',
      fechaAlta: new Date('2026-05-01T14:00:00.000Z'),
      fechaVencimiento: null,
      dosis: '1 inhalación cada 12 horas',
      unidades: 30,
      unidadesRetiradas: 0,
      unidadesPendientes: 30,
      descripcion: null,
      estado: 'disponible',
      ultimoCambioEstado: null,
      hospital: { id: H1, nombre: 'Hospital Central' },
      medico: {
        nombre: 'Juan',
        apellido: 'Médico',
        numeroMatricula: '12345',
      },
      farmaco: {
        id: 'f1',
        nombreComercial: 'Salbutamol',
        descripcion: null,
        presentacion: null,
        cantidad: 100,
        unidad: 'mcg',
      },
      retiros: [],
    },
  ],
};

const RESPUESTAS: Record<TareaIA, unknown> = {
  asistente: {
    respuesta: 'Respuesta del asistente.',
    rutas: [],
    campos: [],
    faltan: [],
  },
  redaccion: { propuesta: 'Paciente estable. Se sugiere control.' },
  resumen: {
    categorias: [
      {
        titulo: 'Consultas registradas',
        items: ['Asma persistente'],
      },
    ],
  },
  imagen: CAMPOS_IMAGEN,
};

function crearProveedor({ falla }: { falla?: Error } = {}) {
  const generarEstructurado = vi.fn(
    async (
      solicitud: Parameters<ProveedorIA['generarEstructurado']>[0],
    ): Promise<Awaited<ReturnType<ProveedorIA['generarEstructurado']>>> => {
      if (falla) throw falla;
      return {
        valor: RESPUESTAS[solicitud.tarea],
        modelo: `modelo-${solicitud.tarea}`,
        uso: { tokensEntrada: 100, tokensSalida: 40 },
      };
    },
  );

  const proveedor: ProveedorIA = {
    nombre: 'fake',
    configurado: true,
    soporta: () => true,
    modeloDe: (tarea) => `modelo-${tarea}`,
    generarTexto: vi.fn(async () => {
      if (falla) throw falla;
      return {
        valor: 'Respuesta del asistente.',
        modelo: 'modelo-asistente',
        uso: { tokensEntrada: 10, tokensSalida: 5 },
      };
    }),
    generarEstructurado,
  };

  return proveedor;
}

function crearHub(
  proveedor: ProveedorIA,
  limites: LimitesIA = { porHora: 20, porDia: 100 },
) {
  return createIaService({
    proveedor,
    limites: createPoliticaLimites(limites),
    // Mismo default que `env.ts`: el prompt del asistente incluye KB y catálogo.
    maxCaracteresEntrada: 12_000,
  });
}

function crearHistorial(datos: HistorialPaciente = HISTORIAL) {
  return {
    obtener: vi.fn().mockResolvedValue(datos),
  };
}

const autenticar: express.RequestHandler = (_req, res, next) => {
  res.locals.auth = { usuarioId: 'u1' };
  next();
};

function montar({
  asignaciones,
  permisos = PERMISOS,
  proveedor = crearProveedor(),
  historial = crearHistorial(),
  auditoriaService,
  limites,
}: {
  asignaciones: Asignacion[];
  permisos?: Record<string, string[]>;
  proveedor?: ProveedorIA;
  historial?: ReturnType<typeof crearHistorial>;
  auditoriaService?: AuditoriaService;
  limites?: LimitesIA;
}) {
  const { actorDeps, permisoDeps, usuarioRolRepository } = contexto(
    asignaciones,
    permisos,
  );
  const ia = crearHub(proveedor, limites);

  const app = createApp({
    authenticate: autenticar,
    requirePermiso: createRequirePermiso(permisoDeps),
    requirePermisosActivos: createRequirePermisosActivos(permisoDeps),
    iaRequireRolAsignado: createRequireRolAsignadoIA(usuarioRolRepository),
    historialRequireActorBody: createRequireActor(actorDeps)(
      historialOpcionesBody,
    ),
    loteRequireHospital: createRequireActor(actorDeps)(loteOpciones.hospital),
    loteRequireAdmin: createRequireActor(actorDeps)(loteOpciones.admin),
    asistenteService: createAsistenteService({ ia }),
    redaccionService: createRedaccionService({ ia }),
    imagenLoteService: createImagenLoteService({ ia }),
    resumenService: createResumenService({ ia, historial }),
    ...(auditoriaService ? { auditoriaService } : {}),
  });

  return { app, proveedor, historial };
}

function conImagen(peticion: Test, hospitalId = H1): Test {
  return peticion
    .field('hospitalId', hospitalId)
    .attach('imagen', PNG, { filename: 'lote.png', contentType: 'image/png' });
}

function textoDeSolicitud(solicitud: {
  mensajes: { contenido: string }[];
}): string {
  return solicitud.mensajes.map((mensaje) => mensaje.contenido).join('\n');
}

describe('Etapa 7 — autorización cruzada', () => {
  it('ignora roles y permisos enviados por el cliente', async () => {
    const activa = asignacion('FARMACEUTA', H1);
    const { app, proveedor, historial } = montar({
      asignaciones: [activa],
    });

    const redaccion = await request(app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', headerVista(activa))
      .send({
        observacion: 'Paciente estable.',
        rol: 'MEDICO',
        permisos: ['turnos.atender'],
      });
    expect(redaccion.status).toBe(403);
    expect(redaccion.body.error.code).toBe('PERMISO_INSUFICIENTE');

    const resumen = await request(app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(activa))
      .send({
        pacienteId: PACIENTE,
        hospitalId: H1,
        rol: 'SUPER_ADMIN',
        permisos: ['historial.ver'],
      });
    expect(resumen.status).toBe(403);
    expect(resumen.body.error.code).toBe('FORBIDDEN');

    expect(proveedor.generarEstructurado).not.toHaveBeenCalled();
    expect(historial.obtener).not.toHaveBeenCalled();
  });

  it('no habilita una feature por tener el rol asignado si la vista activa no corresponde', async () => {
    const medico = asignacion('MEDICO', H1);
    const farmaceuta = asignacion('FARMACEUTA', H1);
    const { app, proveedor, historial } = montar({
      asignaciones: [medico, farmaceuta],
    });

    // FARMACEUTA está asignado, pero la vista activa es MEDICO: el alta de
    // lotes exige el rol de administración de farmacia en la vista activa.
    const imagen = await conImagen(
      request(app)
        .post('/ia/lotes/imagen')
        .set('X-Rol-Activo', headerVista(medico)),
    );
    expect(imagen.status).toBe(403);
    expect(imagen.body.error.code).toBe('FORBIDDEN');

    // MEDICO está asignado, pero la vista activa es FARMACEUTA: la redacción
    // exige el permiso del rol activo y sugiere cambiar de vista.
    const redaccion = await request(app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', headerVista(farmaceuta))
      .send({ observacion: 'Paciente estable.' });
    expect(redaccion.status).toBe(403);
    expect(redaccion.body.error.code).toBe('ROL_NO_SELECCIONADO');
    expect(
      redaccion.body.error.details.some(
        (detalle: { field: string }) => detalle.field === 'rolSugerido',
      ),
    ).toBe(true);

    // El resumen usa la misma lista de roles que el historial: la vista activa
    // FARMACEUTA no entra aunque la cuenta tenga MEDICO asignado.
    const resumen = await request(app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(farmaceuta))
      .send({ pacienteId: PACIENTE, hospitalId: H1 });
    expect(resumen.status).toBe(403);
    expect(resumen.body.error.code).toBe('FORBIDDEN');

    expect(proveedor.generarEstructurado).not.toHaveBeenCalled();
    expect(historial.obtener).not.toHaveBeenCalled();
  });

  it('un administrador sin FARMACEUTA no puede leer imágenes', async () => {
    const admin = asignacion('HOSPITAL_ADMIN', H1);
    const { app, proveedor } = montar({ asignaciones: [admin] });

    const respuesta = await conImagen(
      request(app)
        .post('/ia/lotes/imagen')
        .set('X-Rol-Activo', headerVista(admin)),
    );

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(proveedor.generarEstructurado).not.toHaveBeenCalled();
  });

  it('exige el permiso de dominio además del rol asignado', async () => {
    const medico = asignacion('MEDICO', H1);
    const farmaceuta = asignacion('FARMACEUTA', H1);

    const permisosSinRedaccion = {
      ...PERMISOS,
      MEDICO: PERMISOS.MEDICO.filter((permiso) => permiso !== 'turnos.atender'),
    };
    const sinRedaccion = montar({
      asignaciones: [medico],
      permisos: permisosSinRedaccion,
    });
    const redaccion = await request(sinRedaccion.app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ observacion: 'Paciente estable.' });
    expect(redaccion.status).toBe(403);
    expect(redaccion.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(sinRedaccion.proveedor.generarEstructurado).not.toHaveBeenCalled();

    const permisosSinLotes = {
      ...PERMISOS,
      FARMACEUTA: PERMISOS.FARMACEUTA.filter(
        (permiso) => permiso !== 'lotes.recibir',
      ),
    };
    const sinLotes = montar({
      asignaciones: [farmaceuta],
      permisos: permisosSinLotes,
    });
    const imagen = await conImagen(
      request(sinLotes.app)
        .post('/ia/lotes/imagen')
        .set('X-Rol-Activo', headerVista(farmaceuta)),
    );
    expect(imagen.status).toBe(403);
    expect(imagen.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(sinLotes.proveedor.generarEstructurado).not.toHaveBeenCalled();

    const permisosSinHistorial = {
      ...PERMISOS,
      MEDICO: PERMISOS.MEDICO.filter((permiso) => permiso !== 'historial.ver'),
    };
    const sinHistorial = montar({
      asignaciones: [medico],
      permisos: permisosSinHistorial,
    });
    const resumen = await request(sinHistorial.app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ pacienteId: PACIENTE, hospitalId: H1 });
    expect(resumen.status).toBe(403);
    expect(resumen.body.error.code).toBe('PERMISO_INSUFICIENTE');
    expect(sinHistorial.historial.obtener).not.toHaveBeenCalled();
  });

  it('no permite operar sobre un hospital ajeno a la vista activa', async () => {
    const medico = asignacion('MEDICO', H1);
    const farmaceuta = asignacion('FARMACEUTA', H1);
    const { app, proveedor, historial } = montar({
      asignaciones: [medico, farmaceuta],
    });

    const resumen = await request(app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ pacienteId: PACIENTE, hospitalId: H2 });
    expect(resumen.status).toBe(403);
    expect(resumen.body.error.code).toBe('FORBIDDEN');

    const imagen = await conImagen(
      request(app)
        .post('/ia/lotes/imagen')
        .set('X-Rol-Activo', headerVista(farmaceuta)),
      H2,
    );
    expect(imagen.status).toBe(403);
    expect(imagen.body.error.code).toBe('FORBIDDEN');

    expect(proveedor.generarEstructurado).not.toHaveBeenCalled();
    expect(historial.obtener).not.toHaveBeenCalled();
  });

  it('respeta el gate de recepción del historial antes de llamar al modelo', async () => {
    const medico = asignacion('MEDICO', H1);
    const historial = {
      obtener: vi
        .fn()
        .mockRejectedValue(
          new AppError(
            403,
            'HISTORIAL_NO_HABILITADO',
            'El historial solo está disponible con el paciente recepcionado en este hospital.',
          ),
        ),
    };
    const { app, proveedor } = montar({
      asignaciones: [medico],
      historial,
    });

    const respuesta = await request(app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ pacienteId: PACIENTE, hospitalId: H1 });

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.error.code).toBe('HISTORIAL_NO_HABILITADO');
    expect(proveedor.generarEstructurado).not.toHaveBeenCalled();
  });

  it('rechaza una vista activa que no es una asignación real', async () => {
    const medico = asignacion('MEDICO', H1);
    const { app, proveedor, historial } = montar({ asignaciones: [medico] });
    // El cliente puede escribir cualquier header: si la vista no existe en
    // `usuario_rol`, el servidor no la resuelve y no habilita nada.
    const vistaFalsa = 'r-super-admin-global:global';

    const redaccion = await request(app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', vistaFalsa)
      .send({ observacion: 'Paciente estable.' });
    expect(redaccion.status).toBe(403);

    const resumen = await request(app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', vistaFalsa)
      .send({ pacienteId: PACIENTE, hospitalId: H1 });
    expect(resumen.status).toBe(403);

    const imagen = await conImagen(
      request(app).post('/ia/lotes/imagen').set('X-Rol-Activo', vistaFalsa),
    );
    expect(imagen.status).toBe(403);

    expect(proveedor.generarEstructurado).not.toHaveBeenCalled();
    expect(historial.obtener).not.toHaveBeenCalled();
  });

  it('un paciente no accede a redacción, imágenes ni resumen', async () => {
    const paciente = asignacion('PACIENTE', null);
    const { app, proveedor, historial } = montar({
      asignaciones: [paciente],
    });

    const redaccion = await request(app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', headerVista(paciente))
      .send({ observacion: 'Paciente estable.' });
    expect(redaccion.status).toBe(403);

    const imagen = await conImagen(
      request(app)
        .post('/ia/lotes/imagen')
        .set('X-Rol-Activo', headerVista(paciente)),
    );
    expect(imagen.status).toBe(403);

    const resumen = await request(app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(paciente))
      .send({ pacienteId: PACIENTE, hospitalId: H1 });
    expect(resumen.status).toBe(403);

    expect(proveedor.generarEstructurado).not.toHaveBeenCalled();
    expect(historial.obtener).not.toHaveBeenCalled();

    // El asistente sí responde, pero su catálogo queda acotado a la vista propia
    // del paciente: no expone la farmacia, la atención ni la auditoría.
    const rutas = await request(app)
      .get('/ia/rutas')
      .set('X-Rol-Activo', headerVista(paciente));
    expect(rutas.status).toBe(200);
    const ids = (rutas.body.rutas as { id: string }[]).map((ruta) => ruta.id);
    expect(ids).toContain('/dashboard/mi-historial');
    expect(ids).not.toContain('/dashboard/farmacia');
    expect(ids).not.toContain('/dashboard/sala-espera');
    expect(ids).not.toContain('/dashboard/auditoria');
  });

  it('limita el catálogo del asistente a los permisos de la vista activa', async () => {
    const farmaceuta = asignacion('FARMACEUTA', H1);
    const { app } = montar({ asignaciones: [farmaceuta] });

    const respuesta = await request(app)
      .get('/ia/rutas')
      .set('X-Rol-Activo', headerVista(farmaceuta));

    expect(respuesta.status).toBe(200);
    const ids = (respuesta.body.rutas as { id: string }[]).map(
      (ruta) => ruta.id,
    );
    expect(ids).toContain('/dashboard/farmacia');
    expect(ids).not.toContain('/dashboard/sala-espera');
    expect(ids).not.toContain('/dashboard/auditoria');
    expect(ids).not.toContain('/dashboard/mi-historial');
  });
});

describe('Etapa 7 — aislamiento entre features', () => {
  it('el resumen ignora datos clínicos enviados por el cliente', async () => {
    const medico = asignacion('MEDICO', H1);
    const { app, proveedor, historial } = montar({
      asignaciones: [medico],
    });

    const respuesta = await request(app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(medico))
      .send({
        pacienteId: PACIENTE,
        hospitalId: H1,
        historial: {
          condiciones: [{ nombre: 'ENFERMEDAD INVENTADA' }],
        },
        diagnostico: 'DIAGNOSTICO INVENTADO',
        categorias: [{ titulo: 'Inventada', items: ['SECRETO'] }],
      });

    expect(respuesta.status).toBe(200);
    expect(historial.obtener).toHaveBeenCalledWith(
      expect.objectContaining({ usuarioId: 'u1' }),
      PACIENTE,
      'clinico',
    );
    const solicitud = vi.mocked(proveedor.generarEstructurado).mock
      .calls[0]?.[0];
    const contextoEnviado = textoDeSolicitud(solicitud!);
    expect(contextoEnviado).toContain('Asma persistente');
    expect(contextoEnviado).not.toContain('ENFERMEDAD INVENTADA');
    expect(contextoEnviado).not.toContain('DIAGNOSTICO INVENTADO');
  });

  it('la redacción no recibe historial ni estado del asistente', async () => {
    const medico = asignacion('MEDICO', H1);
    const { app, proveedor } = montar({ asignaciones: [medico] });

    const respuesta = await request(app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', headerVista(medico))
      .send({
        observacion: 'OBSERVACION CLINICA REAL.',
        historial: [{ rol: 'usuario', contenido: 'SECRETO-ASISTENTE' }],
        pregunta: 'SECRETO-PREGUNTA',
        formularioId: 'paciente',
        estadoFormulario: { valores: { nombre: 'SECRETO-FORMULARIO' } },
      });

    expect(respuesta.status).toBe(200);
    const solicitud = vi.mocked(proveedor.generarEstructurado).mock
      .calls[0]?.[0];
    const contextoEnviado = textoDeSolicitud(solicitud!);
    expect(contextoEnviado).toContain('OBSERVACION CLINICA REAL.');
    expect(contextoEnviado).not.toContain('SECRETO-ASISTENTE');
    expect(contextoEnviado).not.toContain('SECRETO-PREGUNTA');
    expect(contextoEnviado).not.toContain('SECRETO-FORMULARIO');
  });

  it('la lectura de imágenes ignora texto clínico extra', async () => {
    const farmaceuta = asignacion('FARMACEUTA', H1);
    const { app, proveedor } = montar({ asignaciones: [farmaceuta] });

    const peticion = request(app)
      .post('/ia/lotes/imagen')
      .set('X-Rol-Activo', headerVista(farmaceuta))
      .field('historial', 'SECRETO-IMAGEN')
      .field('observacion', 'SECRETO-OBSERVACION')
      .field('pacienteId', PACIENTE);
    const respuesta = await conImagen(peticion);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({ campos: CAMPOS_IMAGEN });
    const solicitud = vi.mocked(proveedor.generarEstructurado).mock
      .calls[0]?.[0];
    const contextoEnviado = textoDeSolicitud(solicitud!);
    expect(contextoEnviado).not.toContain('SECRETO-IMAGEN');
    expect(contextoEnviado).not.toContain('SECRETO-OBSERVACION');
    expect(solicitud?.imagen?.base64).toBe(PNG.toString('base64'));
    expect(solicitud?.tarea).toBe('imagen');
  });

  it('cada feature usa su propia tarea del Hub', async () => {
    const medico = asignacion('MEDICO', H1);
    const farmaceuta = asignacion('FARMACEUTA', H1);

    const redaccion = montar({ asignaciones: [medico] });
    await request(redaccion.app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ observacion: 'Paciente estable.' });
    expect(
      vi.mocked(redaccion.proveedor.generarEstructurado).mock.calls[0]?.[0]
        .tarea,
    ).toBe('redaccion');

    const resumen = montar({ asignaciones: [medico] });
    await request(resumen.app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ pacienteId: PACIENTE, hospitalId: H1 });
    expect(
      vi.mocked(resumen.proveedor.generarEstructurado).mock.calls[0]?.[0].tarea,
    ).toBe('resumen');

    const imagen = montar({ asignaciones: [farmaceuta] });
    await conImagen(
      request(imagen.app)
        .post('/ia/lotes/imagen')
        .set('X-Rol-Activo', headerVista(farmaceuta)),
    );
    expect(
      vi.mocked(imagen.proveedor.generarEstructurado).mock.calls[0]?.[0].tarea,
    ).toBe('imagen');
  });
});

describe('Etapa 7 — cuota compartida', () => {
  it('la cuota es por usuario y la consumen todas las features', async () => {
    const medico = asignacion('MEDICO', H1);
    const farmaceuta = asignacion('FARMACEUTA', H1);
    const { app, proveedor } = montar({
      asignaciones: [medico, farmaceuta],
      limites: { porHora: 1, porDia: 10 },
    });

    const primera = await request(app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ observacion: 'Paciente estable.' });
    expect(primera.status).toBe(200);

    // Otra feature, otro rol activo, mismo usuario: la cuota ya está agotada y
    // el proveedor no se vuelve a llamar.
    const segunda = await request(app)
      .post('/ia/asistente')
      .set('X-Rol-Activo', headerVista(farmaceuta))
      .send({ pregunta: '¿Cómo cargo un lote?' });
    expect(segunda.status).toBe(429);
    expect(segunda.body.error.code).toBe('IA_CUOTA_EXCEDIDA');
    expect(proveedor.generarEstructurado).toHaveBeenCalledTimes(1);
    expect(proveedor.generarTexto).not.toHaveBeenCalled();
  });
});

describe('Etapa 7 — fallo del proveedor', () => {
  it('traduce los errores del SDK sin exponer detalles internos', () => {
    const casos: Array<{
      error: unknown;
      status: number;
      code: string;
    }> = [
      { error: { status: 401 }, status: 503, code: 'IA_NO_CONFIGURADA' },
      { error: { status: 403 }, status: 503, code: 'IA_NO_CONFIGURADA' },
      {
        error: { status: 429 },
        status: 429,
        code: 'IA_LIMITE_PROVEEDOR',
      },
      {
        error: { status: 400 },
        status: 502,
        code: 'IA_RESPUESTA_INVALIDA',
      },
      {
        error: { status: 500 },
        status: 502,
        code: 'IA_PROVEEDOR_NO_DISPONIBLE',
      },
      {
        error: { name: 'AbortError' },
        status: 504,
        code: 'IA_TIMEOUT',
      },
      {
        error: new Error('falla desconocida'),
        status: 502,
        code: 'IA_PROVEEDOR_NO_DISPONIBLE',
      },
    ];

    for (const caso of casos) {
      const traducido = mapearErrorGroq(caso.error);
      expect(traducido.status, JSON.stringify(caso.error)).toBe(caso.status);
      expect(traducido.code, JSON.stringify(caso.error)).toBe(caso.code);
    }

    const conDetalleInterno = mapearErrorGroq({
      status: 500,
      message: 'apiKey=sk-secreto interno',
    });
    expect(conDetalleInterno.message).not.toContain('sk-secreto');
    expect(conDetalleInterno.message).not.toContain('apiKey');
  });

  it('propaga el fallo del proveedor en las cuatro features sin filtrar contenido', async () => {
    const medico = asignacion('MEDICO', H1);
    const farmaceuta = asignacion('FARMACEUTA', H1);
    const falla = new AppError(
      502,
      'IA_PROVEEDOR_NO_DISPONIBLE',
      'El servicio de IA no está disponible en este momento.',
    );
    const { app } = montar({
      asignaciones: [medico, farmaceuta],
      proveedor: crearProveedor({ falla }),
    });

    const asistente = await request(app)
      .post('/ia/asistente')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ pregunta: '¿Qué módulos tiene Curita?' });
    expect(asistente.status).toBe(502);
    expect(asistente.body.error.code).toBe('IA_PROVEEDOR_NO_DISPONIBLE');
    expect(JSON.stringify(asistente.body)).not.toContain(
      '¿Qué módulos tiene Curita?',
    );

    const redaccion = await request(app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ observacion: 'OBSERVACION-SECRETA' });
    expect(redaccion.status).toBe(502);
    expect(redaccion.body.error.code).toBe('IA_PROVEEDOR_NO_DISPONIBLE');
    expect(JSON.stringify(redaccion.body)).not.toContain('OBSERVACION-SECRETA');

    const resumen = await request(app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ pacienteId: PACIENTE, hospitalId: H1 });
    expect(resumen.status).toBe(502);
    expect(resumen.body.error.code).toBe('IA_PROVEEDOR_NO_DISPONIBLE');
    expect(JSON.stringify(resumen.body)).not.toContain('DIAGNOSTICO-SECRETO');

    const imagen = await conImagen(
      request(app)
        .post('/ia/lotes/imagen')
        .set('X-Rol-Activo', headerVista(farmaceuta)),
    );
    expect(imagen.status).toBe(502);
    expect(imagen.body.error.code).toBe('IA_PROVEEDOR_NO_DISPONIBLE');
    expect(JSON.stringify(imagen.body)).not.toContain('iVBOR');
  });
});

describe('Etapa 7 — redacción de datos sensibles', () => {
  it('la auditoría de las cuatro features registra solo metadatos', async () => {
    const registrar = vi.fn().mockResolvedValue(undefined);
    const auditoriaService = {
      registrar,
      listar: vi.fn(),
      obtener: vi.fn(),
    } as unknown as AuditoriaService;
    const medico = asignacion('MEDICO', H1);
    const farmaceuta = asignacion('FARMACEUTA', H1);
    const { app } = montar({
      asignaciones: [medico, farmaceuta],
      auditoriaService,
    });

    const redaccion = await request(app)
      .post('/ia/redaccion')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ observacion: 'OBSERVACION-SECRETA' });
    expect(redaccion.status).toBe(200);

    const asistente = await request(app)
      .post('/ia/asistente')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ pregunta: 'PREGUNTA-SECRETA sobre el sistema' });
    expect(asistente.status).toBe(200);

    const resumen = await request(app)
      .post('/ia/resumen')
      .set('X-Rol-Activo', headerVista(medico))
      .send({ pacienteId: PACIENTE, hospitalId: H1 });
    expect(resumen.status).toBe(200);

    const imagen = await conImagen(
      request(app)
        .post('/ia/lotes/imagen')
        .set('X-Rol-Activo', headerVista(farmaceuta))
        .field('historial', 'SECRETO-IMAGEN'),
    );
    expect(imagen.status).toBe(200);

    expect(registrar).toHaveBeenCalledTimes(4);
    const entradas = registrar.mock.calls.map(
      (llamada) => llamada[0] as Record<string, unknown>,
    );
    const serializado = JSON.stringify(entradas);
    expect(serializado).not.toContain('OBSERVACION-SECRETA');
    expect(serializado).not.toContain('DIAGNOSTICO-SECRETO');
    expect(serializado).not.toContain('SECRETO-IMAGEN');
    expect(serializado).not.toContain('PREGUNTA-SECRETA');
    expect(serializado).not.toContain('Ibuprofeno');
    expect(serializado).not.toContain('iVBOR');

    const datos = entradas.map(
      (entrada) => entrada.datos as Record<string, unknown>,
    );
    expect(datos.map((dato) => dato.tarea)).toEqual(
      expect.arrayContaining(['asistente', 'redaccion', 'resumen', 'imagen']),
    );
    for (const dato of datos) {
      expect(dato).toMatchObject({ exito: true });
      expect(dato).not.toHaveProperty('propuesta');
      expect(dato).not.toHaveProperty('categorias');
      expect(dato).not.toHaveProperty('campos');
      expect(dato).not.toHaveProperty('mensajes');
      expect(dato).not.toHaveProperty('respuesta');
    }
  });
});
