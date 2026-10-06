#!/usr/bin/env bash
#
# Aplica los modelos de docs/models/ a la base Postgres, en orden de
# dependencias, y al final ejecuta mer.sql (FKs).
#
# Uso:
#   ./apply.sh            # resetea el schema public y aplica todo (default)
#   RESET=0 ./apply.sh    # aplica sin resetear (incremental)
#
# Variables:
#   CONTAINER  nombre del contenedor de la db (default: curita-db-1)
#   POSTGRES_USER / POSTGRES_DB / POSTGRES_PASSWORD  credenciales

set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONTAINER="${CONTAINER:-curita-db-1}"
DB_USER="${POSTGRES_USER:-curita}"
DB_NAME="${POSTGRES_DB:-curita}"
RESET="${RESET:-1}"

# Orden de dependencias: la tabla padre antes que la hija.
TABLES=(
  persona
  usuario
  paciente
  profesional
  medico
  enfermero
  farmaceuta
  especialidad
  medico_especialidad
  hospital
  rol
  permiso
  permiso_rol
  usuario_rol
  usuario_permiso
  farmaco
  principio_activo
  excipiente
  condicion
  farmaco_pa
  farmaco_ex
  contraindicado_con
  contraindicado_en
  estudio
  estado_estudio
  estudio_condicion
  consultorio
  turno
  estado_turno
  visita
  lote
  estado_lote
  receta
  estado_receta
  retiro
)

run_psql() {
  docker exec -i "$CONTAINER" \
    psql -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 "$@"
}

if [ "$RESET" = "1" ]; then
  echo "==> reset schema public"
  run_psql -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;' >/dev/null
fi

for table in "${TABLES[@]}"; do
  echo "==> $table"
  run_psql -f - < "$DIR/$table/$table.sql"
done

echo "==> mer.sql"
run_psql -f - < "$DIR/mer.sql"

echo "OK"
