import { Navigate, Route, Routes } from 'react-router';

import { DashboardLayout } from '@/components/dashboard/DashboardLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';
import Home from '@/pages/Home';
import NotFound from '@/pages/NotFound';
import SinAcceso from '@/pages/SinAcceso';
import AdjuntoEstudioPreview from '@/pages/AdjuntoEstudioPreview';
import SignIn from '@/pages/auth/SignIn';
import SignUp from '@/pages/auth/SignUp';
import AtencionMedica from '@/pages/dashboard/AtencionMedica';
import Auditoria from '@/pages/dashboard/Auditoria';
import Condiciones from '@/pages/dashboard/Condiciones';
import Configuracion from '@/pages/dashboard/Configuracion';
import DashboardOverview from '@/pages/dashboard/DashboardOverview';
import Estudios from '@/pages/dashboard/Estudios';
import Hospitales from '@/pages/dashboard/Hospitales';
import Farmacia from '@/pages/dashboard/Farmacia';
import HistorialPaciente from '@/pages/dashboard/HistorialPaciente';
import MiHistorial from '@/pages/dashboard/MiHistorial';
import MisEstudios from '@/pages/dashboard/MisEstudios';
import MisEmisiones from '@/pages/dashboard/MisEmisiones';
import MisRecetas from '@/pages/dashboard/MisRecetas';
import MisTurnos from '@/pages/dashboard/MisTurnos';
import MiAgenda from '@/pages/dashboard/MiAgenda';
import Pacientes from '@/pages/dashboard/Pacientes';
import Profesionales from '@/pages/dashboard/Profesionales';
import Recepcion from '@/pages/dashboard/Recepcion';
import Recetas from '@/pages/dashboard/Recetas';
import EmitirReceta from '@/pages/dashboard/EmitirReceta';
import RecetaImprimible from '@/pages/dashboard/RecetaImprimible';
import Roles from '@/pages/dashboard/Roles';
import SalaEspera from '@/pages/dashboard/SalaEspera';
import SolicitarTurno from '@/pages/dashboard/SolicitarTurno';
import TurnoComprobante from '@/pages/dashboard/TurnoComprobante';
import Turnos from '@/pages/dashboard/Turnos';
import Usuarios from '@/pages/dashboard/Usuarios';
import { rolesDeVista } from '@/lib/dashboard-nav';
import { VISTAS_POR_ORIGEN_RECETA } from '@/lib/recetas';
import {
  RequireArea,
  RequireAuth,
  RequireGuest,
  RequirePermiso,
  RequireRecetaImpresion,
} from '@/routes/guards';

export function AppRoutes() {
  return (
    <Routes>
      {/* Area autenticada: cada area usa su propio layout, sin header ni footer publico */}
      <Route element={<RequireAuth />}>
        <Route path="/sin-acceso" element={<SinAcceso />} />

        {/* Compatibilidad con enlaces viejos: la cuenta ahora se configura
            dentro del dashboard. */}
        <Route
          path="/cuenta"
          element={<Navigate to="/dashboard/configuracion" replace />}
        />

        <Route element={<RequireArea area="dashboard" />}>
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardOverview />} />
            {/* Cada ruta con item de nav exige su permiso: ocultar el link no
                protege la URL, y el server vuelve a exigirlo en el endpoint. */}
            <Route
              element={
                <RequirePermiso
                  permiso="hospitales.ver"
                  roles={rolesDeVista('/dashboard/hospitales')}
                />
              }
            >
              <Route path="hospitales" element={<Hospitales />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="usuarios.ver"
                  roles={rolesDeVista('/dashboard/usuarios')}
                />
              }
            >
              <Route path="usuarios" element={<Usuarios />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="profesionales.ver"
                  roles={rolesDeVista('/dashboard/profesionales')}
                />
              }
            >
              <Route path="profesionales" element={<Profesionales />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="roles.ver"
                  roles={rolesDeVista('/dashboard/roles')}
                />
              }
            >
              <Route path="roles" element={<Roles />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="pacientes.ver"
                  roles={rolesDeVista('/dashboard/pacientes')}
                />
              }
            >
              <Route path="pacientes" element={<Pacientes />} />
            </Route>
            <Route element={<RequirePermiso permiso="historial.ver" />}>
              <Route
                path="pacientes/:idPersona/historial"
                element={<HistorialPaciente />}
              />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="historial.propio"
                  roles={rolesDeVista('/dashboard/mi-historial')}
                />
              }
            >
              <Route path="mi-historial" element={<MiHistorial />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="turnos.ver"
                  roles={rolesDeVista('/dashboard/turnos')}
                />
              }
            >
              <Route path="turnos" element={<Turnos />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="turnos.ver"
                  roles={rolesDeVista('/dashboard/mi-agenda')}
                />
              }
            >
              <Route path="mi-agenda" element={<MiAgenda />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="turnos.recepcionar"
                  roles={rolesDeVista('/dashboard/recepcion')}
                />
              }
            >
              <Route path="recepcion" element={<Recepcion />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="turnos.atender"
                  roles={rolesDeVista('/dashboard/sala-espera')}
                />
              }
            >
              <Route path="sala-espera" element={<SalaEspera />} />
              <Route path="atencion/:idTurno" element={<AtencionMedica />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="turnos.solicitar"
                  roles={rolesDeVista('/dashboard/solicitar-turno')}
                />
              }
            >
              <Route path="solicitar-turno" element={<SolicitarTurno />} />
              <Route path="mis-turnos" element={<MisTurnos />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="estudios.verificar"
                  roles={rolesDeVista('/dashboard/estudios')}
                />
              }
            >
              <Route path="estudios" element={<Estudios />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="estudios.subir"
                  roles={rolesDeVista('/dashboard/mis-estudios')}
                />
              }
            >
              <Route path="mis-estudios" element={<MisEstudios />} />
            </Route>
            {/* El comprobante cuelga de `turnos.ver` para que lo abran tanto
                recepción como el paciente, sin la guarda de programación. */}
            <Route element={<RequirePermiso permiso="turnos.ver" />}>
              <Route
                path="turnos/:id/comprobante"
                element={<TurnoComprobante />}
              />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="farmacos.ver"
                  roles={rolesDeVista('/dashboard/farmacia')}
                />
              }
            >
              <Route path="farmacia" element={<Farmacia />} />
            </Route>
            <Route element={<RequirePermiso permiso="recetas.ver" />}>
              <Route
                element={
                  <RequirePermiso
                    permiso="recetas.ver"
                    roles={VISTAS_POR_ORIGEN_RECETA['mis-recetas'].roles}
                  />
                }
              >
                <Route path="mis-recetas" element={<MisRecetas />} />
              </Route>
              <Route
                element={
                  <RequirePermiso
                    permiso="recetas.ver"
                    roles={VISTAS_POR_ORIGEN_RECETA.emitidas.roles}
                  />
                }
              >
                <Route path="recetas/emitidas" element={<MisEmisiones />} />
              </Route>
              <Route
                element={
                  <RequirePermiso
                    permiso="recetas.ver"
                    roles={VISTAS_POR_ORIGEN_RECETA.recetas.roles}
                  />
                }
              >
                <Route path="recetas" element={<Recetas />} />
              </Route>
              <Route element={<RequireRecetaImpresion />}>
                <Route path="recetas/:id" element={<RecetaImprimible />} />
              </Route>
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="recetas.emitir"
                  roles={rolesDeVista('/dashboard/recetas/emitir')}
                />
              }
            >
              <Route path="recetas/emitir" element={<EmitirReceta />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="condiciones.ver"
                  roles={rolesDeVista('/dashboard/condiciones')}
                />
              }
            >
              <Route path="condiciones" element={<Condiciones />} />
            </Route>
            <Route
              element={
                <RequirePermiso
                  permiso="auditoria.ver"
                  roles={rolesDeVista('/dashboard/auditoria')}
                />
              }
            >
              <Route path="auditoria" element={<Auditoria />} />
            </Route>
            <Route path="configuracion" element={<Configuracion />} />
          </Route>

          {/* Vista previa de un adjunto de estudio en su propia pestaña. Queda
              fuera del layout para mostrar el archivo a pantalla completa; el
              acceso lo sigue decidiendo el endpoint de descarga. */}
          <Route
            path="/adjuntos/estudios/:idEstudio/:idAdjunto"
            element={<AdjuntoEstudioPreview />}
          />
        </Route>
      </Route>

      {/* Rutas publicas con header y footer publico */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />

        <Route element={<RequireGuest />}>
          <Route path="/auth/sign-up" element={<SignUp />} />
          <Route path="/auth/sign-in" element={<SignIn />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
