-- AKASH-214 (HU036) · Tarifas de envío por distrito de la propietaria (22/11/2026)
-- No crea tablas: reutiliza zona_envio (costo) y distrito (zona_envio_id) de HU026.
-- Cada tarifa es una zona; los distritos de la lista se asignan a su zona.
-- Los distritos que no están en la lista quedan sin cobertura (zona_envio_id = NULL), que es E4 de HU036.
--
-- Protección contra nombres escritos distinto:
--   * Compara sin mayúsculas, tildes ni espacios extra, y acepta alias ("Surco" = "Santiago de Surco").
--   * NO crea distritos. Si un nombre de la lista no encuentra su distrito, o encuentra más de uno,
--     el script se detiene con un error que dice cuál es, y no cambia nada.
--     Solución: agregar el nombre que usa la base como alias en la lista y volver a correrlo.
-- Idempotente: se puede ejecutar más de una vez.

BEGIN;

-- 0. Normalización: minúsculas, sin tildes, sin espacios extra
CREATE OR REPLACE FUNCTION pg_temp.norm(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT regexp_replace(translate(lower(trim(t)), 'áéíóúüñ', 'aeiouun'), '\s+', ' ', 'g')
$$;

-- 1. Lista de la propietaria, con los nombres tal como están en la tabla distrito (consulta del 30/11/2026).
--    La propietaria escribió «Surco» y «Magdalena»; en la base son «Santiago de Surco» y «Magdalena del Mar».
CREATE TEMP TABLE tarifa_distrito(nombre text, zona text, alias text[]) ON COMMIT DROP;
INSERT INTO tarifa_distrito VALUES
  ('La Molina', 'Tarifa S/ 8', '{}'),
  ('Ate', 'Tarifa S/ 10', '{}'),
  ('Santa Anita', 'Tarifa S/ 10', '{}'),
  ('San Luis', 'Tarifa S/ 10', '{}'),
  ('San Borja', 'Tarifa S/ 10', '{}'),
  ('Santiago de Surco', 'Tarifa S/ 10', '{}'),
  ('Miraflores', 'Tarifa S/ 12', '{}'),
  ('Surquillo', 'Tarifa S/ 12', '{}'),
  ('San Juan de Miraflores', 'Tarifa S/ 12', '{}'),
  ('Chorrillos', 'Tarifa S/ 12', '{}'),
  ('Barranco', 'Tarifa S/ 12', '{}'),
  ('San Isidro', 'Tarifa S/ 12', '{}'),
  ('Lince', 'Tarifa S/ 12', '{}'),
  ('Magdalena del Mar', 'Tarifa S/ 12', '{}'),
  ('Jesús María', 'Tarifa S/ 12', '{}'),
  ('La Victoria', 'Tarifa S/ 12', '{}'),
  ('El Agustino', 'Tarifa S/ 12', '{}'),
  ('Cercado de Lima', 'Tarifa S/ 12', '{}'),
  ('Breña', 'Tarifa S/ 12', '{}'),
  ('Pueblo Libre', 'Tarifa S/ 12', '{}'),
  ('Callao', 'Tarifa S/ 14', '{}'),
  ('Los Olivos', 'Tarifa S/ 14', '{}'),
  ('San Martín de Porres', 'Tarifa S/ 14', '{}'),
  ('Independencia', 'Tarifa S/ 14', '{}'),
  ('San Juan de Lurigancho', 'Tarifa S/ 14', '{}'),
  ('San Miguel', 'Tarifa S/ 14', '{}'),
  ('Villa El Salvador', 'Tarifa S/ 14', '{}'),
  ('Villa María del Triunfo', 'Tarifa S/ 14', '{}');
  -- Pendiente (AKASH-218): Rímac y los distritos de la parte cortada de la imagen.

-- 2. Emparejar cada nombre de la lista con el distrito de la base
CREATE TEMP TABLE emparejado ON COMMIT DROP AS
SELECT td.nombre AS lista, td.zona, d.id AS distrito_id, d.nombre AS en_base
FROM tarifa_distrito td
LEFT JOIN distrito d
  ON pg_temp.norm(d.nombre) = pg_temp.norm(td.nombre)
  OR pg_temp.norm(d.nombre) = ANY (SELECT pg_temp.norm(a) FROM unnest(td.alias) a);

-- 3. Control: se detiene si algo no calza (nada se modifica)
DO $$
DECLARE faltan text; dobles text;
BEGIN
  SELECT string_agg(lista, ', ') INTO faltan FROM emparejado WHERE distrito_id IS NULL;
  SELECT string_agg(lista || ' → ' || n || ' distritos', ', ') INTO dobles
  FROM (SELECT lista, count(*) n FROM emparejado GROUP BY lista HAVING count(*) > 1) x;
  IF faltan IS NOT NULL THEN
    RAISE EXCEPTION 'Sin distrito en la base para: %. Agrega como alias el nombre que usa la tabla distrito.', faltan;
  END IF;
  IF dobles IS NOT NULL THEN
    RAISE EXCEPTION 'Más de un distrito para: %. Revisa duplicados en la tabla distrito.', dobles;
  END IF;
END $$;

-- 4. Zonas por tarifa (se crean si no existen y quedan activas con su costo).
--    En Supabase, zona_envio.id no muestra valor por defecto: si la columna no es identity ni tiene secuencia,
--    el id se asigna a mano a partir del máximo actual.
DO $$
DECLARE auto boolean;
BEGIN
  SELECT a.attidentity <> '' OR pg_get_serial_sequence('zona_envio', 'id') IS NOT NULL
         OR EXISTS (SELECT 1 FROM pg_attrdef ad WHERE ad.adrelid = a.attrelid AND ad.adnum = a.attnum)
    INTO auto
  FROM pg_attribute a WHERE a.attrelid = 'zona_envio'::regclass AND a.attname = 'id';

  IF auto THEN
    INSERT INTO zona_envio (nombre, costo, activa)
    SELECT t.nombre, t.costo, true
    FROM (VALUES ('Tarifa S/ 8', 8.00), ('Tarifa S/ 10', 10.00),
                 ('Tarifa S/ 12', 12.00), ('Tarifa S/ 14', 14.00)) AS t(nombre, costo)
    WHERE NOT EXISTS (SELECT 1 FROM zona_envio z WHERE z.nombre = t.nombre);
  ELSE
    INSERT INTO zona_envio (id, nombre, costo, activa)
    SELECT (SELECT coalesce(max(id), 0) FROM zona_envio) + row_number() OVER (ORDER BY t.costo), t.nombre, t.costo, true
    FROM (VALUES ('Tarifa S/ 8', 8.00), ('Tarifa S/ 10', 10.00),
                 ('Tarifa S/ 12', 12.00), ('Tarifa S/ 14', 14.00)) AS t(nombre, costo)
    WHERE NOT EXISTS (SELECT 1 FROM zona_envio z WHERE z.nombre = t.nombre);
  END IF;
END $$;

UPDATE zona_envio z SET costo = t.costo, activa = true
FROM (VALUES ('Tarifa S/ 8', 8.00), ('Tarifa S/ 10', 10.00),
             ('Tarifa S/ 12', 12.00), ('Tarifa S/ 14', 14.00)) AS t(nombre, costo)
WHERE z.nombre = t.nombre;

-- 5. Todos sin cobertura y luego se asignan los de la lista
UPDATE distrito SET zona_envio_id = NULL;
UPDATE distrito d
SET zona_envio_id = z.id
FROM emparejado e
JOIN zona_envio z ON z.nombre = e.zona
WHERE d.id = e.distrito_id;

-- 6. Zonas de prueba «[Prueba] Zona 1/2/3»: quedan sin distritos y se borran (compromiso C-13).
--    Ninguna otra tabla apunta a zona_envio (pedido guarda su propio costo_envio y apunta a distrito).
DELETE FROM zona_envio z
WHERE z.nombre LIKE '[Prueba]%'
  AND NOT EXISTS (SELECT 1 FROM distrito d WHERE d.zona_envio_id = z.id);

-- 7. Revisión: deben salir 28 filas. Quedan sin cobertura los otros 22 distritos, entre ellos Rímac (AKASH-218) y Ancón,
--    que hoy tiene la tarifa de prueba de S/ 15.
SELECT z.costo, e.lista, e.en_base
FROM emparejado e JOIN zona_envio z ON z.nombre = e.zona
ORDER BY z.costo, e.lista;

COMMIT;  -- cambiar por ROLLBACK para probar sin guardar
