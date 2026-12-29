-- Aura Farmers: real-time updates for EVERY field of EVERY app table.
-- Safe to re-run. If the backend only has REST credentials, run this file once
-- in the Supabase SQL Editor (a service-role REST key cannot execute DDL).

-- 1. Emit full before/after row images into the WAL so UPDATE/DELETE events
--    expose every column (not only the primary key).
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'users', 'scheme_categories', 'document_types', 'schemes', 'supported_portals',
    'farmers', 'farmer_documents', 'farmer_scheme_matches', 'scheme_applications',
    'crops_catalog', 'diseases_pests_catalog', 'kb_chunks'
  ] LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', tbl);
    END IF;
  END LOOP;
END $$;

-- 2. Add every table to the Supabase Realtime publication (postgres_changes).
DO $$
DECLARE
  tbl text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;

  FOREACH tbl IN ARRAY ARRAY[
    'users', 'scheme_categories', 'document_types', 'schemes', 'supported_portals',
    'farmers', 'farmer_documents', 'farmer_scheme_matches', 'scheme_applications',
    'crops_catalog', 'diseases_pests_catalog', 'kb_chunks'
  ] LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL
       AND NOT EXISTS (
         SELECT 1
         FROM pg_publication_tables
         WHERE pubname = 'supabase_realtime'
           AND schemaname = 'public'
           AND tablename = tbl
       ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

-- 3. Non-destructive upsert key for eligibility matches written by the app.
CREATE UNIQUE INDEX IF NOT EXISTS farmer_scheme_matches_farmer_scheme_uidx
  ON public.farmer_scheme_matches (farmer_id, scheme_id);

-- 4. Keep updated_at accurate whenever a row is modified.
CREATE OR REPLACE FUNCTION public.aura_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = COALESCE(NEW.updated_at, NOW());
  RETURN NEW;
END $$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'users', 'schemes', 'farmers', 'farmer_documents', 'scheme_applications',
    'crops_catalog', 'diseases_pests_catalog'
  ] LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL
       AND EXISTS (
         SELECT 1 FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = tbl AND column_name = 'updated_at'
       ) THEN
      EXECUTE format('DROP TRIGGER IF EXISTS aura_touch_%I ON public.%I', tbl, tbl);
      EXECUTE format(
        'CREATE TRIGGER aura_touch_%I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.aura_touch_updated_at()',
        tbl, tbl
      );
    END IF;
  END LOOP;
END $$;

-- 5. LISTEN/NOTIFY change feed with column names (never column values, so no PII
--    is broadcast). Complements Supabase Realtime for direct PostgreSQL listeners
--    and for writes made from the dashboard or SQL Editor.
CREATE OR REPLACE FUNCTION public.aura_notify_db_change()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  row_json jsonb;
  cols text[] := ARRAY[]::text[];
  farmer_id_val bigint := NULL;
  scheme_id_val bigint := NULL;
  record_id_val text := NULL;
BEGIN
  IF TG_OP = 'DELETE' THEN
    row_json := to_jsonb(OLD);
  ELSE
    row_json := to_jsonb(NEW);
  END IF;

  IF row_json ? 'farmer_id' AND row_json->>'farmer_id' ~ '^[0-9]+$' THEN
    farmer_id_val := (row_json->>'farmer_id')::bigint;
  END IF;
  IF row_json ? 'scheme_id' AND row_json->>'scheme_id' ~ '^[0-9]+$' THEN
    scheme_id_val := (row_json->>'scheme_id')::bigint;
  END IF;
  IF row_json ? 'id' THEN
    record_id_val := row_json->>'id';
  END IF;

  SELECT array_agg(k.key ORDER BY k.key) INTO cols FROM jsonb_object_keys(row_json) AS k(key);

  PERFORM pg_notify('aura_db_changes', jsonb_build_object(
    'table', TG_TABLE_NAME,
    'operation', TG_OP,
    'id', record_id_val,
    'farmer_id', farmer_id_val,
    'scheme_id', scheme_id_val,
    'columns', to_jsonb(COALESCE(cols, ARRAY[]::text[])),
    'timestamp', (EXTRACT(EPOCH FROM clock_timestamp()) * 1000)::bigint
  )::text);

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'users', 'scheme_categories', 'document_types', 'schemes', 'supported_portals',
    'farmers', 'farmer_documents', 'farmer_scheme_matches', 'scheme_applications',
    'crops_catalog', 'diseases_pests_catalog', 'kb_chunks'
  ] LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('DROP TRIGGER IF EXISTS aura_notify_%I ON public.%I', tbl, tbl);
      EXECUTE format(
        'CREATE TRIGGER aura_notify_%I AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.aura_notify_db_change()',
        tbl, tbl
      );
    END IF;
  END LOOP;
END $$;
