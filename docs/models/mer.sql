-- MER de Curita
-- Relaciones (FKs) centralizadas.
--
-- Las claves foráneas viven acá y no dentro de cada tabla para no depender del
-- orden de creación. Cada tabla se define en docs/models/<tabla>/<tabla>.sql.
--
-- Convención:
--   ALTER TABLE <origen> ADD CONSTRAINT fk_<origen>_<destino>
--     FOREIGN KEY (<columna>) REFERENCES <destino> (id);

-- ============================================================================
-- persona
-- ============================================================================
-- Sin FKs salientes. Sus relaciones 1:1 (usuario, paciente) y la herencia con
-- profesionales/enfermero/medico se agregan al definir esas tablas.

-- ============================================================================
-- usuario
-- ============================================================================
ALTER TABLE usuario
  ADD CONSTRAINT fk_usuario_persona
  FOREIGN KEY (id_persona) REFERENCES persona (id)
  ON DELETE CASCADE;

-- ============================================================================
-- paciente
-- ============================================================================
ALTER TABLE paciente
  ADD CONSTRAINT fk_paciente_persona
  FOREIGN KEY (id_persona) REFERENCES persona (id)
  ON DELETE CASCADE;

-- ============================================================================
-- hospital
-- ============================================================================
-- Sin FKs salientes. usuario_rol la referenciará.

-- ============================================================================
-- rol
-- ============================================================================
-- Sin FKs salientes. usuario_rol la referenciará.

-- ============================================================================
-- permiso
-- ============================================================================
-- Sin FKs salientes. rol_permiso la referenciará.

-- ============================================================================
-- permiso_rol
-- ============================================================================
ALTER TABLE permiso_rol
  ADD CONSTRAINT fk_permiso_rol_permiso
  FOREIGN KEY (id_permiso) REFERENCES permiso (id)
  ON DELETE CASCADE;

ALTER TABLE permiso_rol
  ADD CONSTRAINT fk_permiso_rol_rol
  FOREIGN KEY (id_rol) REFERENCES rol (id)
  ON DELETE CASCADE;

-- ============================================================================
-- usuario_rol
-- ============================================================================
-- id_hospital es nullable: NULL representa un rol global (p. ej. PACIENTE,
-- SUPER_ADMIN). Unicidad solo sobre asignaciones activas, tratando NULL como
-- valor, vía usuario_rol_asignacion_activa_idx.
ALTER TABLE usuario_rol
  ADD CONSTRAINT fk_usuario_rol_usuario
  FOREIGN KEY (id_usuario) REFERENCES usuario (id)
  ON DELETE CASCADE;

ALTER TABLE usuario_rol
  ADD CONSTRAINT fk_usuario_rol_rol
  FOREIGN KEY (id_rol) REFERENCES rol (id)
  ON DELETE CASCADE;

ALTER TABLE usuario_rol
  ADD CONSTRAINT fk_usuario_rol_hospital
  FOREIGN KEY (id_hospital) REFERENCES hospital (id)
  ON DELETE CASCADE;

-- ============================================================================
-- usuario_permiso
-- ============================================================================
-- id_hospital es nullable: NULL representa un permiso global. Unicidad solo
-- sobre asignaciones activas vía usuario_permiso_asignacion_activa_idx.
ALTER TABLE usuario_permiso
  ADD CONSTRAINT fk_usuario_permiso_usuario
  FOREIGN KEY (id_usuario) REFERENCES usuario (id)
  ON DELETE CASCADE;

ALTER TABLE usuario_permiso
  ADD CONSTRAINT fk_usuario_permiso_permiso
  FOREIGN KEY (id_permiso) REFERENCES permiso (id)
  ON DELETE CASCADE;

ALTER TABLE usuario_permiso
  ADD CONSTRAINT fk_usuario_permiso_hospital
  FOREIGN KEY (id_hospital) REFERENCES hospital (id)
  ON DELETE CASCADE;
