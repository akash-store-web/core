-- AKASH-244: RLS en todas las tablas de public y sin permisos para anon ni authenticated.
-- La aplicacion accede a los datos solo a traves de FastAPI.
-- No borra ni modifica datos. Se puede ejecutar mas de una vez.
BEGIN;

DO $$
DECLARE t record;
BEGIN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
    END LOOP;
END $$;

REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;

COMMIT;
