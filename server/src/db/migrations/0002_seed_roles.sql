-- Custom SQL migration file, put your code below! --

INSERT INTO "rol" ("nombre", "descripcion") VALUES
  ('SUPER_ADMIN',     'Administración global del sistema'),
  ('HOSPITAL_ADMIN',  'Administración de un hospital'),
  ('MEDICO',          'Atención médica, turnos y recetas'),
  ('ENFERMERO',       'Funciones propias de enfermería y atención'),
  ('RECEPCIONISTA',   'Gestión operativa de pacientes y turnos'),
  ('PACIENTE',        'Gestión de sus datos, turnos y acceso a su información'),
  ('AUDITOR',         'Consulta de información y auditoría, sin modificar datos')
ON CONFLICT ("nombre") DO NOTHING;
