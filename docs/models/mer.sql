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
-- profesional
-- ============================================================================
-- Marca que la persona es profesional de la salud. Los subtipos cuelgan de acá.
ALTER TABLE profesional
  ADD CONSTRAINT fk_profesional_persona
  FOREIGN KEY (id_persona) REFERENCES persona (id)
  ON DELETE CASCADE;

-- ============================================================================
-- medico
-- ============================================================================
-- La PK es la misma columna que la FK: un medico no puede existir sin su fila
-- en profesional (invariante de herencia).
ALTER TABLE medico
  ADD CONSTRAINT fk_medico_profesional
  FOREIGN KEY (id_persona) REFERENCES profesional (id_persona)
  ON DELETE CASCADE;

-- ============================================================================
-- enfermero
-- ============================================================================
ALTER TABLE enfermero
  ADD CONSTRAINT fk_enfermero_profesional
  FOREIGN KEY (id_persona) REFERENCES profesional (id_persona)
  ON DELETE CASCADE;

-- ============================================================================
-- farmaceuta
-- ============================================================================
ALTER TABLE farmaceuta
  ADD CONSTRAINT fk_farmaceuta_profesional
  FOREIGN KEY (id_persona) REFERENCES profesional (id_persona)
  ON DELETE CASCADE;

-- ============================================================================
-- especialidad
-- ============================================================================
-- Sin FKs salientes. medico_especialidad la referenciara.

-- ============================================================================
-- medico_especialidad
-- ============================================================================
ALTER TABLE medico_especialidad
  ADD CONSTRAINT fk_medico_especialidad_medico
  FOREIGN KEY (id_persona) REFERENCES medico (id_persona)
  ON DELETE CASCADE;

ALTER TABLE medico_especialidad
  ADD CONSTRAINT fk_medico_especialidad_especialidad
  FOREIGN KEY (id_especialidad) REFERENCES especialidad (id)
  ON DELETE CASCADE;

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

-- Auditoría de la asignación: el usuario que la creó y el que la revocó.
-- ON DELETE SET NULL conserva la fila y la fecha aunque se elimine la cuenta.
ALTER TABLE usuario_rol
  ADD CONSTRAINT fk_usuario_rol_asignado_por
  FOREIGN KEY (id_asignado_por) REFERENCES usuario (id)
  ON DELETE SET NULL;

ALTER TABLE usuario_rol
  ADD CONSTRAINT fk_usuario_rol_revocado_por
  FOREIGN KEY (id_revocado_por) REFERENCES usuario (id)
  ON DELETE SET NULL;

-- Trigger de alcance: SUPER_ADMIN y PACIENTE solo con id_hospital NULL; el
-- resto de los roles exige hospital. Se valida al insertar y al cambiar rol,
-- hospital o fecha de baja (reactivación).
CREATE OR REPLACE FUNCTION validar_usuario_rol_alcance()
RETURNS trigger AS $$
DECLARE
  nombre_rol text;
BEGIN
  IF NEW.fecha_baja IS NOT NULL THEN
    RETURN NEW;
  END IF;

  SELECT nombre INTO nombre_rol FROM rol WHERE id = NEW.id_rol;
  IF nombre_rol IS NULL THEN
    RAISE EXCEPTION 'Rol inexistente: %', NEW.id_rol;
  END IF;

  IF nombre_rol IN ('SUPER_ADMIN', 'PACIENTE') THEN
    IF NEW.id_hospital IS NOT NULL THEN
      RAISE EXCEPTION 'El rol % debe ser global', nombre_rol;
    END IF;
  ELSE
    IF NEW.id_hospital IS NULL THEN
      RAISE EXCEPTION 'El rol % requiere hospital', nombre_rol;
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER usuario_rol_alcance_trg
BEFORE INSERT OR UPDATE OF id_rol, id_hospital, fecha_baja
ON usuario_rol
FOR EACH ROW
EXECUTE FUNCTION validar_usuario_rol_alcance();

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

-- ============================================================================
-- farmaco
-- ============================================================================
-- Sin FKs salientes. farmaco_pa, farmaco_ex, contraindicado_con,
-- contraindicado_en, receta y lote la referenciaran.

-- ============================================================================
-- principio_activo
-- ============================================================================
-- Sin FKs salientes. farmaco_pa la referenciara.

-- ============================================================================
-- excipiente
-- ============================================================================
-- Sin FKs salientes. farmaco_ex la referenciara.

-- ============================================================================
-- condicion
-- ============================================================================
-- Sin FKs salientes. contraindicado_en y estudio_condicion la referenciaran.

-- ============================================================================
-- farmaco_pa
-- ============================================================================
ALTER TABLE farmaco_pa
  ADD CONSTRAINT fk_farmaco_pa_farmaco
  FOREIGN KEY (id_farmaco) REFERENCES farmaco (id)
  ON DELETE CASCADE;

ALTER TABLE farmaco_pa
  ADD CONSTRAINT fk_farmaco_pa_principio_activo
  FOREIGN KEY (id_principio_activo) REFERENCES principio_activo (id)
  ON DELETE CASCADE;

-- ============================================================================
-- farmaco_ex
-- ============================================================================
ALTER TABLE farmaco_ex
  ADD CONSTRAINT fk_farmaco_ex_farmaco
  FOREIGN KEY (id_farmaco) REFERENCES farmaco (id)
  ON DELETE CASCADE;

ALTER TABLE farmaco_ex
  ADD CONSTRAINT fk_farmaco_ex_excipiente
  FOREIGN KEY (id_excipiente) REFERENCES excipiente (id)
  ON DELETE CASCADE;

-- ============================================================================
-- contraindicado_con
-- ============================================================================
-- Dos FKs al mismo farmaco.id, por eso los constraints llevan nombres
-- distintos. La relacion no es simetrica: si A contraindica B, no implica que
-- B contraindique A.
ALTER TABLE contraindicado_con
  ADD CONSTRAINT fk_contraindicado_con_farmaco
  FOREIGN KEY (id_farmaco) REFERENCES farmaco (id)
  ON DELETE CASCADE;

ALTER TABLE contraindicado_con
  ADD CONSTRAINT fk_contraindicado_con_farmaco_relacionado
  FOREIGN KEY (id_farmaco_relacionado) REFERENCES farmaco (id)
  ON DELETE CASCADE;

-- ============================================================================
-- contraindicado_en
-- ============================================================================
ALTER TABLE contraindicado_en
  ADD CONSTRAINT fk_contraindicado_en_farmaco
  FOREIGN KEY (id_farmaco) REFERENCES farmaco (id)
  ON DELETE CASCADE;

ALTER TABLE contraindicado_en
  ADD CONSTRAINT fk_contraindicado_en_condicion
  FOREIGN KEY (id_condicion) REFERENCES condicion (id)
  ON DELETE CASCADE;

-- ============================================================================
-- estudio
-- ============================================================================
-- id_hospital es nullable a proposito (un estudio puede quedar sin hospital) y
-- con ON DELETE set null: al dar de baja el hospital la FK queda en NULL.
ALTER TABLE estudio
  ADD CONSTRAINT fk_estudio_paciente
  FOREIGN KEY (id_paciente) REFERENCES paciente (id_persona)
  ON DELETE CASCADE;

ALTER TABLE estudio
  ADD CONSTRAINT fk_estudio_hospital
  FOREIGN KEY (id_hospital) REFERENCES hospital (id)
  ON DELETE SET NULL;

-- ============================================================================
-- estado_estudio
-- ============================================================================
-- Entidad debil: PK (id_estudio, numero). El estado actual es la ultima fila.
ALTER TABLE estado_estudio
  ADD CONSTRAINT fk_estado_estudio_estudio
  FOREIGN KEY (id_estudio) REFERENCES estudio (id)
  ON DELETE CASCADE;

-- id_usuario nullable: las transiciones automaticas no tienen autor.
ALTER TABLE estado_estudio
  ADD CONSTRAINT fk_estado_estudio_usuario
  FOREIGN KEY (id_usuario) REFERENCES usuario (id)
  ON DELETE SET NULL;

-- ============================================================================
-- estudio_condicion
-- ============================================================================
ALTER TABLE estudio_condicion
  ADD CONSTRAINT fk_estudio_condicion_estudio
  FOREIGN KEY (id_estudio) REFERENCES estudio (id)
  ON DELETE CASCADE;

ALTER TABLE estudio_condicion
  ADD CONSTRAINT fk_estudio_condicion_condicion
  FOREIGN KEY (id_condicion) REFERENCES condicion (id)
  ON DELETE CASCADE;

-- ============================================================================
-- consultorio
-- ============================================================================
ALTER TABLE consultorio
  ADD CONSTRAINT fk_consultorio_hospital
  FOREIGN KEY (id_hospital) REFERENCES hospital (id)
  ON DELETE CASCADE;

-- ============================================================================
-- turno
-- ============================================================================
-- id_persona referencia medico.id_persona, no persona: solo un medico puede
-- tener turnos. id_especialidad es ON DELETE RESTRICT porque no se puede borrar
-- una especialidad que ya tiene turnos.
ALTER TABLE turno
  ADD CONSTRAINT fk_turno_hospital
  FOREIGN KEY (id_hospital) REFERENCES hospital (id)
  ON DELETE CASCADE;

ALTER TABLE turno
  ADD CONSTRAINT fk_turno_medico
  FOREIGN KEY (id_persona) REFERENCES medico (id_persona)
  ON DELETE CASCADE;

ALTER TABLE turno
  ADD CONSTRAINT fk_turno_especialidad
  FOREIGN KEY (id_especialidad) REFERENCES especialidad (id)
  ON DELETE RESTRICT;

-- ============================================================================
-- estado_turno
-- ============================================================================
-- Entidad debil: PK (id_turno, numero). El estado actual es la ultima fila.
-- id_paciente e id_consultorio se llenan al asignar/atender el turno.
ALTER TABLE estado_turno
  ADD CONSTRAINT fk_estado_turno_turno
  FOREIGN KEY (id_turno) REFERENCES turno (id)
  ON DELETE CASCADE;

ALTER TABLE estado_turno
  ADD CONSTRAINT fk_estado_turno_usuario
  FOREIGN KEY (id_usuario) REFERENCES usuario (id)
  ON DELETE SET NULL;

ALTER TABLE estado_turno
  ADD CONSTRAINT fk_estado_turno_paciente
  FOREIGN KEY (id_paciente) REFERENCES paciente (id_persona)
  ON DELETE SET NULL;

-- El MER declaraba (numero_consultorio, id_hospital); con PK propia en
-- consultorio alcanza una sola columna.
ALTER TABLE estado_turno
  ADD CONSTRAINT fk_estado_turno_consultorio
  FOREIGN KEY (id_consultorio) REFERENCES consultorio (id)
  ON DELETE SET NULL;

-- ============================================================================
-- visita
-- ============================================================================
-- FK compuesta: el orden de columnas debe coincidir con la PK de estado_turno
-- (id_turno, numero), si no Postgres rechaza la constraint.
ALTER TABLE visita
  ADD CONSTRAINT fk_visita_paciente
  FOREIGN KEY (id_paciente) REFERENCES paciente (id_persona)
  ON DELETE CASCADE;

ALTER TABLE visita
  ADD CONSTRAINT visita_estado_turno_fk
  FOREIGN KEY (id_turno, numero_estado_turno)
  REFERENCES estado_turno (id_turno, numero)
  ON DELETE CASCADE;

-- ============================================================================
-- lote
-- ============================================================================
-- id_farmaco es RESTRICT: el historial de consumo de un farmaco no se pierde
-- al borrarlo del catalogo.
ALTER TABLE lote
  ADD CONSTRAINT fk_lote_hospital
  FOREIGN KEY (id_hospital) REFERENCES hospital (id)
  ON DELETE CASCADE;

ALTER TABLE lote
  ADD CONSTRAINT fk_lote_farmaco
  FOREIGN KEY (id_farmaco) REFERENCES farmaco (id)
  ON DELETE RESTRICT;

-- ============================================================================
-- estado_lote
-- ============================================================================
-- Entidad debil: PK (id_lote, numero). El estado actual es la ultima fila.
ALTER TABLE estado_lote
  ADD CONSTRAINT fk_estado_lote_lote
  FOREIGN KEY (id_lote) REFERENCES lote (id)
  ON DELETE CASCADE;

-- id_usuario nullable: las transiciones automaticas no tienen autor.
ALTER TABLE estado_lote
  ADD CONSTRAINT fk_estado_lote_usuario
  FOREIGN KEY (id_usuario) REFERENCES usuario (id)
  ON DELETE SET NULL;

-- ============================================================================
-- receta
-- ============================================================================
-- id_persona referencia medico.id_persona: solo un medico puede prescribir.
-- RESTRICT porque no se puede borrar a un medico que ya prescribio, ni a un
-- farmaco con recetas historicas.
ALTER TABLE receta
  ADD CONSTRAINT fk_receta_paciente
  FOREIGN KEY (id_paciente) REFERENCES paciente (id_persona)
  ON DELETE CASCADE;

ALTER TABLE receta
  ADD CONSTRAINT fk_receta_medico
  FOREIGN KEY (id_persona) REFERENCES medico (id_persona)
  ON DELETE RESTRICT;

ALTER TABLE receta
  ADD CONSTRAINT fk_receta_farmaco
  FOREIGN KEY (id_farmaco) REFERENCES farmaco (id)
  ON DELETE RESTRICT;

ALTER TABLE receta
  ADD CONSTRAINT fk_receta_hospital
  FOREIGN KEY (id_hospital) REFERENCES hospital (id)
  ON DELETE CASCADE;

-- ============================================================================
-- estado_receta
-- ============================================================================
-- Entidad debil: PK (id_receta, numero). El estado actual es la ultima fila.
ALTER TABLE estado_receta
  ADD CONSTRAINT fk_estado_receta_receta
  FOREIGN KEY (id_receta) REFERENCES receta (id)
  ON DELETE CASCADE;

-- id_usuario nullable: las transiciones automaticas no tienen autor.
ALTER TABLE estado_receta
  ADD CONSTRAINT fk_estado_receta_usuario
  FOREIGN KEY (id_usuario) REFERENCES usuario (id)
  ON DELETE SET NULL;

-- ============================================================================
-- retiro
-- ============================================================================
-- id_lote es nullable: un retiro sin lote no tiene sobre que descontar, pero el
-- registro del retiro se conserva.
ALTER TABLE retiro
  ADD CONSTRAINT fk_retiro_lote
  FOREIGN KEY (id_lote) REFERENCES lote (id)
  ON DELETE CASCADE;

-- FK compuesta: el orden de columnas debe coincidir con la PK de estado_receta
-- (id_receta, numero), si no Postgres rechaza la constraint. Ambas columnas
-- son nullable, asi que ON DELETE SET NULL es valido y no contradice el check
-- de paridad: SET NULL deja las dos columnas en NULL.
ALTER TABLE retiro
  ADD CONSTRAINT retiro_estado_receta_fk
  FOREIGN KEY (id_receta, numero_estado_receta)
  REFERENCES estado_receta (id_receta, numero)
  ON DELETE SET NULL;
