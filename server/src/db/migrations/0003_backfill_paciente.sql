-- Custom SQL migration file, put your code below! --

INSERT INTO "usuario_rol" ("id_usuario", "id_rol", "id_hospital")
SELECT u."id", r."id", NULL
FROM "usuario" u
CROSS JOIN "rol" r
WHERE r."nombre" = 'PACIENTE'
  AND NOT EXISTS (
    SELECT 1
    FROM "usuario_rol" ur
    WHERE ur."id_usuario" = u."id"
      AND ur."fecha_baja" IS NULL
  )
ON CONFLICT DO NOTHING;