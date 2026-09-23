# Modelos de datos (MER)

> **Nota:** a partir de la incorporación de Drizzle, la **fuente de verdad** del
> modelo es el schema TypeScript en `server/src/db/schema/` y las migraciones en
> `server/src/db/migrations/`. Este directorio queda como **documentación** de
> referencia del MER (SQL legible + relaciones en `mer.sql`).

Definiciones SQL del modelo entidad-relación de Curita. Una carpeta por tabla.

```
docs/models/
├── README.md              # este archivo: convenciones
├── mer.sql                # FKs y relaciones centralizadas
└── <tabla>/
    └── <tabla>.sql        # CREATE TABLE de esa tabla
```

## Convenciones

- **Motor:** PostgreSQL 17.
- **Idioma:** español.
- **Nombres:** singular y `snake_case` (`persona`, `numero_documento`).
- **PK:** `uuid PRIMARY KEY DEFAULT gen_random_uuid()` en todas las tablas.
- **Timestamps:** `timestamptz NOT NULL DEFAULT now()` para `fecha_alta` y
  `fecha_actualizacion`.
- **Baja lógica:** `fecha_baja timestamptz` (nullable). `NULL` = activo; con
  valor = dado de baja. Reemplaza al flag `activo`.
- **FKs:** no se declaran dentro de la tabla; se centralizan en `mer.sql` con
  `ALTER TABLE ... ADD CONSTRAINT`, para no depender del orden de creación.
- **Enums:** `CREATE TYPE <nombre> AS ENUM (...)` en el archivo de la tabla que
  lo define; se reutiliza desde otras tablas.
- **Email:** unicidad case-insensitive con índice `lower(email)`.
- **Tipos:** usar el tipo más adecuado (p. ej. `varchar` para teléfono,
  `bigint` para documento), evitando `int` salvo que el rango lo justifique.

## Flujo

Al agregar una tabla:

1. Crear `docs/models/<tabla>/<tabla>.sql` con su `CREATE TABLE`.
2. Registrar sus constraints y relaciones en `docs/models/mer.sql`.
3. Validar la sintaxis ejecutando los `.sql` sobre una base Postgres.
