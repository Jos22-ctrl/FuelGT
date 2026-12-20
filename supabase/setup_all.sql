-- ==============================================================================
-- FuelGT — SETUP COMPLETO AUTOMÁTICO PARA SUPABASE (TODO EN UN SOLO ARCHIVO)
-- ==============================================================================
-- Cómo usarlo:
--   1. Abre tu proyecto en Supabase -> SQL Editor -> New query
--   2. Pega TODO este archivo y presiona "Run"
--   3. Es 100% idempotente: puedes ejecutarlo varias veces sin duplicar datos.
--
-- Qué crea e inicializa:
--   - 13 tablas relacionales, índices, restricciones y triggers de updated_at
--   - Trigger automático para crear perfil + rol 'collaborator' al registrarse
--   - Políticas Row Level Security (RLS) completas en todas las tablas
--   - Bucket privado 'report-evidence' en Supabase Storage
--   - Catálogo oficial INE: 22 departamentos y 17 municipios de Jutiapa
--   - 3 combustibles, 6 marcas (con URL oficial cuando aplica) y 4 fuentes
--   - 9 estaciones públicas verificadas en Jutiapa (sin precios inventados)
--   - 18 registros públicos de referencia del MEM (octubre – diciembre 2026)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. ENUMERACIONES CONTROLADAS
-- ==============================================================================
DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('public', 'collaborator', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.report_status AS ENUM ('pending', 'under_review', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.source_kind AS ENUM ('mem', 'external', 'manual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.official_price_kind AS ENUM ('published', 'reference', 'monitored', 'minimum');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.import_format AS ENUM ('csv', 'excel', 'pdf', 'api', 'manual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.import_status AS ENUM ('pending', 'running', 'completed', 'completed_with_errors', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.service_modality AS ENUM ('self_service', 'full_service', 'unspecified');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ==============================================================================
-- 2. TABLAS RELACIONALES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ine_code CHAR(2) NOT NULL UNIQUE,
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  region VARCHAR(60) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.municipalities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  ine_code CHAR(4) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL,
  is_cabecera BOOLEAN NOT NULL DEFAULT FALSE,
  latitude DOUBLE PRECISION CHECK (latitude IS NULL OR (latitude BETWEEN 13.5 AND 18.0)),
  longitude DOUBLE PRECISION CHECK (longitude IS NULL OR (longitude BETWEEN -92.5 AND -88.0)),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (department_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_municipalities_department ON public.municipalities(department_id);

CREATE TABLE IF NOT EXISTS public.brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  is_independent BOOLEAN NOT NULL DEFAULT FALSE,
  website_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.fuel_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(24) NOT NULL UNIQUE CHECK (code IN ('superior', 'regular', 'diesel')),
  name VARCHAR(60) NOT NULL UNIQUE,
  short_name VARCHAR(24) NOT NULL,
  reference_unit VARCHAR(24) NOT NULL DEFAULT 'GTQ/galón',
  display_order SMALLINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  organization VARCHAR(120),
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  is_authorized_collaborator BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.app_role NOT NULL DEFAULT 'collaborator',
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
CREATE INDEX IF NOT EXISTS idx_user_roles_user ON public.user_roles(user_id);

CREATE TABLE IF NOT EXISTS public.stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commercial_name VARCHAR(140) NOT NULL,
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  municipality_id UUID NOT NULL REFERENCES public.municipalities(id) ON DELETE RESTRICT,
  address TEXT,
  latitude DOUBLE PRECISION CHECK (latitude IS NULL OR (latitude BETWEEN 13.5 AND 18.0)),
  longitude DOUBLE PRECISION CHECK (longitude IS NULL OR (longitude BETWEEN -92.5 AND -88.0)),
  coordinates_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  source_notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((latitude IS NULL) = (longitude IS NULL))
);
CREATE INDEX IF NOT EXISTS idx_stations_dept_muni ON public.stations(department_id, municipality_id);
CREATE INDEX IF NOT EXISTS idx_stations_brand ON public.stations(brand_id);

CREATE TABLE IF NOT EXISTS public.data_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  institution VARCHAR(160) NOT NULL,
  kind public.source_kind NOT NULL,
  source_url TEXT,
  supported_formats TEXT[] NOT NULL DEFAULT ARRAY['csv', 'excel', 'pdf'],
  automation_status VARCHAR(40) NOT NULL DEFAULT 'manual_only'
    CHECK (automation_status IN ('automated', 'semi_automated', 'manual_only', 'unavailable')),
  limitations TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.import_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  data_source_id UUID REFERENCES public.data_sources(id) ON DELETE SET NULL,
  source_url TEXT,
  file_name VARCHAR(255),
  file_hash CHAR(64),
  document_type public.import_format NOT NULL,
  status public.import_status NOT NULL DEFAULT 'pending',
  published_at TIMESTAMPTZ,
  extracted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  rows_total INTEGER NOT NULL DEFAULT 0 CHECK (rows_total >= 0),
  rows_valid INTEGER NOT NULL DEFAULT 0 CHECK (rows_valid >= 0),
  rows_inserted INTEGER NOT NULL DEFAULT 0 CHECK (rows_inserted >= 0),
  rows_duplicates INTEGER NOT NULL DEFAULT 0 CHECK (rows_duplicates >= 0),
  rows_rejected INTEGER NOT NULL DEFAULT 0 CHECK (rows_rejected >= 0),
  errors_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  executed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_import_jobs_hash ON public.import_jobs(file_hash);
CREATE INDEX IF NOT EXISTS idx_import_jobs_status ON public.import_jobs(status, extracted_at DESC);

CREATE TABLE IF NOT EXISTS public.official_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fuel_type_id UUID NOT NULL REFERENCES public.fuel_types(id) ON DELETE RESTRICT,
  department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT,
  municipality_id UUID REFERENCES public.municipalities(id) ON DELETE RESTRICT,
  price_kind public.official_price_kind NOT NULL DEFAULT 'reference',
  service_modality public.service_modality NOT NULL DEFAULT 'unspecified',
  price_gtq_gallon NUMERIC(8, 2) NOT NULL CHECK (price_gtq_gallon > 0 AND price_gtq_gallon < 200),
  original_price NUMERIC(10, 4) NOT NULL CHECK (original_price > 0),
  original_unit VARCHAR(40) NOT NULL DEFAULT 'GTQ/galón',
  observed_at DATE NOT NULL,
  published_at TIMESTAMPTZ,
  data_source_id UUID NOT NULL REFERENCES public.data_sources(id) ON DELETE RESTRICT,
  import_job_id UUID REFERENCES public.import_jobs(id) ON DELETE SET NULL,
  source_url TEXT,
  notes TEXT,
  dedupe_hash CHAR(64) NOT NULL UNIQUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_official_prices_lookup
  ON public.official_prices(department_id, municipality_id, fuel_type_id, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_official_prices_observed ON public.official_prices(observed_at DESC);

CREATE TABLE IF NOT EXISTS public.price_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  station_id UUID REFERENCES public.stations(id) ON DELETE RESTRICT,
  proposed_station_name VARCHAR(140),
  proposed_brand_id UUID REFERENCES public.brands(id) ON DELETE SET NULL,
  department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE RESTRICT,
  municipality_id UUID NOT NULL REFERENCES public.municipalities(id) ON DELETE RESTRICT,
  fuel_type_id UUID NOT NULL REFERENCES public.fuel_types(id) ON DELETE RESTRICT,
  service_modality public.service_modality NOT NULL DEFAULT 'unspecified',
  price_gtq_gallon NUMERIC(8, 2) NOT NULL CHECK (price_gtq_gallon > 0 AND price_gtq_gallon < 200),
  original_price NUMERIC(10, 4) NOT NULL CHECK (original_price > 0),
  original_unit VARCHAR(40) NOT NULL DEFAULT 'GTQ/galón',
  observed_at DATE NOT NULL,
  evidence_url TEXT,
  evidence_storage_path TEXT,
  notes TEXT,
  status public.report_status NOT NULL DEFAULT 'pending',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_no_self_review CHECK (reviewed_by IS NULL OR reviewed_by <> reporter_id)
);
CREATE INDEX IF NOT EXISTS idx_price_reports_status ON public.price_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_price_reports_reporter ON public.price_reports(reporter_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.station_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_id UUID NOT NULL REFERENCES public.stations(id) ON DELETE RESTRICT,
  fuel_type_id UUID NOT NULL REFERENCES public.fuel_types(id) ON DELETE RESTRICT,
  service_modality public.service_modality NOT NULL DEFAULT 'unspecified',
  price_gtq_gallon NUMERIC(8, 2) NOT NULL CHECK (price_gtq_gallon > 0 AND price_gtq_gallon < 200),
  original_price NUMERIC(10, 4) NOT NULL CHECK (original_price > 0),
  original_unit VARCHAR(40) NOT NULL DEFAULT 'GTQ/galón',
  observed_at DATE NOT NULL,
  data_source_id UUID REFERENCES public.data_sources(id) ON DELETE SET NULL,
  price_report_id UUID REFERENCES public.price_reports(id) ON DELETE SET NULL,
  import_job_id UUID REFERENCES public.import_jobs(id) ON DELETE SET NULL,
  verification_state VARCHAR(24) NOT NULL DEFAULT 'verified'
    CHECK (verification_state IN ('verified', 'reported')),
  dedupe_hash CHAR(64) NOT NULL UNIQUE,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_station_prices_lookup
  ON public.station_prices(station_id, fuel_type_id, observed_at DESC);
CREATE INDEX IF NOT EXISTS idx_station_prices_observed ON public.station_prices(observed_at DESC);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email VARCHAR(255),
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- ==============================================================================
-- 3. TRIGGERS (updated_at + auto-creación de perfil/rol en Supabase Auth)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'departments','municipalities','brands','fuel_types','profiles',
    'stations','data_sources','import_jobs','price_reports'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      tbl, tbl
    );
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, organization, is_authorized_collaborator)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, 'usuario'), '@', 1)),
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'organization'), ''),
    FALSE
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'collaborator')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ==============================================================================
-- 4. ROW LEVEL SECURITY (RLS) Y STORAGE (100% idempotente)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_authorized_collaborator()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'admin') OR (
    public.has_role(auth.uid(), 'collaborator')
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND is_authorized_collaborator = TRUE
    )
  );
$$;

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.municipalities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fuel_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.official_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.station_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.price_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'departments','municipalities','brands','fuel_types','stations','data_sources'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS "public_read_%I" ON public.%I', tbl, tbl);
    EXECUTE format('CREATE POLICY "public_read_%I" ON public.%I FOR SELECT USING (TRUE)', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS "admin_manage_%I" ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "admin_manage_%I" ON public.%I FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin())',
      tbl, tbl
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS "public_read_official_prices" ON public.official_prices;
CREATE POLICY "public_read_official_prices" ON public.official_prices FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "admin_insert_official_prices" ON public.official_prices;
CREATE POLICY "admin_insert_official_prices" ON public.official_prices FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "public_read_station_prices" ON public.station_prices;
CREATE POLICY "public_read_station_prices" ON public.station_prices FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS "admin_insert_station_prices" ON public.station_prices;
CREATE POLICY "admin_insert_station_prices" ON public.station_prices FOR INSERT WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "users_read_own_profile" ON public.profiles;
CREATE POLICY "users_read_own_profile" ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());
DROP POLICY IF EXISTS "users_insert_own_profile" ON public.profiles;
CREATE POLICY "users_insert_own_profile" ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND is_authorized_collaborator = FALSE);
DROP POLICY IF EXISTS "users_update_own_profile" ON public.profiles;
CREATE POLICY "users_update_own_profile" ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND is_authorized_collaborator = (SELECT p.is_authorized_collaborator FROM public.profiles p WHERE p.id = auth.uid()));
DROP POLICY IF EXISTS "admin_manage_profiles" ON public.profiles;
CREATE POLICY "admin_manage_profiles" ON public.profiles FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "users_read_own_roles" ON public.user_roles;
CREATE POLICY "users_read_own_roles" ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());
DROP POLICY IF EXISTS "admin_manage_roles" ON public.user_roles;
CREATE POLICY "admin_manage_roles" ON public.user_roles FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "collab_insert_reports" ON public.price_reports;
CREATE POLICY "collab_insert_reports" ON public.price_reports FOR INSERT
  WITH CHECK (
    auth.uid() = reporter_id
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND public.is_authorized_collaborator()
  );
DROP POLICY IF EXISTS "read_own_or_admin_reports" ON public.price_reports;
CREATE POLICY "read_own_or_admin_reports" ON public.price_reports FOR SELECT
  USING (auth.uid() = reporter_id OR public.is_admin());
DROP POLICY IF EXISTS "admin_review_reports" ON public.price_reports;
CREATE POLICY "admin_review_reports" ON public.price_reports FOR UPDATE
  USING (public.is_admin() AND reporter_id <> auth.uid())
  WITH CHECK (public.is_admin() AND reporter_id <> auth.uid() AND reviewed_by = auth.uid());

DROP POLICY IF EXISTS "admin_manage_import_jobs" ON public.import_jobs;
CREATE POLICY "admin_manage_import_jobs" ON public.import_jobs FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "admin_read_audit_logs" ON public.audit_logs;
CREATE POLICY "admin_read_audit_logs" ON public.audit_logs FOR SELECT
  USING (public.is_admin());
DROP POLICY IF EXISTS "admin_insert_audit_logs" ON public.audit_logs;
CREATE POLICY "admin_insert_audit_logs" ON public.audit_logs FOR INSERT
  WITH CHECK (public.is_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'report-evidence',
  'report-evidence',
  FALSE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "collab_upload_evidence" ON storage.objects;
CREATE POLICY "collab_upload_evidence" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'report-evidence'
    AND auth.role() = 'authenticated'
    AND public.is_authorized_collaborator()
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "read_own_or_admin_evidence" ON storage.objects;
CREATE POLICY "read_own_or_admin_evidence" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'report-evidence'
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );

-- ==============================================================================
-- 5. SEED DE CATÁLOGOS OFICIALES INE, MARCAS Y FUENTES
-- ==============================================================================
INSERT INTO public.fuel_types (code, name, short_name, reference_unit, display_order) VALUES
  ('superior', 'Gasolina superior', 'Superior', 'GTQ/galón', 1),
  ('regular',  'Gasolina regular',  'Regular',  'GTQ/galón', 2),
  ('diesel',   'Diésel',            'Diésel',   'GTQ/galón', 3)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.departments (ine_code, name, slug, region, is_active) VALUES
  ('01', 'Guatemala',       'guatemala',       'Metropolitana', TRUE),
  ('02', 'El Progreso',     'el-progreso',     'Nororiente',    FALSE),
  ('03', 'Sacatepéquez',    'sacatepequez',    'Central',       FALSE),
  ('04', 'Chimaltenango',   'chimaltenango',   'Central',       FALSE),
  ('05', 'Escuintla',       'escuintla',       'Central',       FALSE),
  ('06', 'Santa Rosa',      'santa-rosa',      'Suroriente',    FALSE),
  ('07', 'Sololá',          'solola',          'Suroccidente',  FALSE),
  ('08', 'Totonicapán',     'totonicapan',     'Suroccidente',  FALSE),
  ('09', 'Quetzaltenango',  'quetzaltenango',  'Suroccidente',  FALSE),
  ('10', 'Suchitepéquez',   'suchitepequez',   'Suroccidente',  FALSE),
  ('11', 'Retalhuleu',      'retalhuleu',      'Suroccidente',  FALSE),
  ('12', 'San Marcos',      'san-marcos',      'Suroccidente',  FALSE),
  ('13', 'Huehuetenango',   'huehuetenango',   'Noroccidente',  FALSE),
  ('14', 'Quiché',          'quiche',          'Noroccidente',  FALSE),
  ('15', 'Baja Verapaz',    'baja-verapaz',    'Norte',         FALSE),
  ('16', 'Alta Verapaz',    'alta-verapaz',    'Norte',         FALSE),
  ('17', 'Petén',           'peten',           'Petén',         FALSE),
  ('18', 'Izabal',          'izabal',          'Nororiente',    FALSE),
  ('19', 'Zacapa',          'zacapa',          'Nororiente',    FALSE),
  ('20', 'Chiquimula',      'chiquimula',      'Nororiente',    FALSE),
  ('21', 'Jalapa',          'jalapa',          'Suroriente',    FALSE),
  ('22', 'Jutiapa',         'jutiapa',         'Suroriente',    TRUE)
ON CONFLICT (ine_code) DO NOTHING;

INSERT INTO public.municipalities (department_id, ine_code, name, slug, is_cabecera)
SELECT d.id, m.ine_code, m.name, m.slug, m.is_cabecera
FROM public.departments d
CROSS JOIN (VALUES
  ('2201', 'Jutiapa',             'jutiapa',             TRUE),
  ('2202', 'El Progreso',         'el-progreso',         FALSE),
  ('2203', 'Santa Catarina Mita', 'santa-catarina-mita', FALSE),
  ('2204', 'Agua Blanca',         'agua-blanca',         FALSE),
  ('2205', 'Asunción Mita',       'asuncion-mita',       FALSE),
  ('2206', 'Yupiltepeque',        'yupiltepeque',        FALSE),
  ('2207', 'Atescatempa',         'atescatempa',         FALSE),
  ('2208', 'Jerez',               'jerez',               FALSE),
  ('2209', 'El Adelanto',         'el-adelanto',         FALSE),
  ('2210', 'Zapotitlán',          'zapotitlan',          FALSE),
  ('2211', 'Comapa',              'comapa',              FALSE),
  ('2212', 'Jalpatagua',          'jalpatagua',          FALSE),
  ('2213', 'Conguaco',            'conguaco',            FALSE),
  ('2214', 'Moyuta',              'moyuta',              FALSE),
  ('2215', 'Pasaco',              'pasaco',              FALSE),
  ('2216', 'San José Acatempa',   'san-jose-acatempa',   FALSE),
  ('2217', 'Quesada',             'quesada',             FALSE)
) AS m(ine_code, name, slug, is_cabecera)
WHERE d.ine_code = '22'
ON CONFLICT (ine_code) DO NOTHING;

INSERT INTO public.brands (name, slug, is_independent, website_url) VALUES
  ('Shell',         'shell',         FALSE, 'https://www.shell.com.gt'),
  ('Texaco',        'texaco',        FALSE, NULL),
  ('Uno',           'uno',           FALSE, 'https://www.uno.com.gt'),
  ('Puma',          'puma',          FALSE, NULL),
  ('Don Arturo',    'don-arturo',    FALSE, 'https://somosdonarturo.gt'),
  ('Independiente', 'independiente', TRUE,  NULL)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.data_sources (code, name, institution, kind, source_url, supported_formats, automation_status, limitations) VALUES
  (
    'mem_dgh_reference',
    'Precios de referencia semanales — DGH',
    'Ministerio de Energía y Minas de Guatemala (MEM)',
    'mem',
    'https://www.mem.gob.gt',
    ARRAY['pdf', 'excel', 'csv'],
    'manual_only',
    'El MEM publica tablas periódicas en su portal institucional en formato PDF o Excel sin una API REST pública verificada.'
  ),
  (
    'mem_dgh_monitored',
    'Monitoreo de precios al consumidor — DGH / DIACO',
    'Ministerio de Energía y Minas / DIACO',
    'mem',
    'https://www.mem.gob.gt',
    ARRAY['excel', 'csv', 'pdf'],
    'manual_only',
    'Publicación periódica tras operativos institucionales. No se realiza scraping indiscriminado.'
  ),
  (
    'manual_admin',
    'Registro manual verificado',
    'Equipo editorial FuelGT',
    'manual',
    NULL,
    ARRAY['manual', 'csv'],
    'manual_only',
    'Entrada directa de observaciones verificadas en campo o transcripción de documentos oficiales con respaldo.'
  ),
  (
    'community_collaborators',
    'Reportes comunitarios de colaboradores',
    'Red de colaboradores FuelGT',
    'external',
    NULL,
    ARRAY['manual'],
    'semi_automated',
    'Todo reporte pasa por revisión administrativa obligatoria antes de publicarse como dato verificado.'
  )
ON CONFLICT (code) DO NOTHING;

-- ==============================================================================
-- 6. LAS 9 ESTACIONES PÚBLICAS VERIFICADAS EN JUTIAPA (sin precios inventados)
-- ==============================================================================
INSERT INTO public.stations (
  commercial_name, brand_id, department_id, municipality_id, address,
  latitude, longitude, coordinates_verified, source_notes
)
SELECT
  s.commercial_name, b.id, d.id, m.id, s.address,
  s.latitude, s.longitude, TRUE, s.source_notes
FROM (VALUES
  ('Shell Estadio Jutiapa',        'shell',         '2201', 'Área urbana, cerca del Estadio Winston Pineda Gudiel, Jutiapa',          14.30015, -89.89390, 'OpenStreetMap Node 12394650928 / Mapcarta'),
  ('Shell Terminal de Buses',      'shell',         '2201', 'Inmediaciones Terminal de Buses Extraurbanos, Jutiapa',                  14.29371, -89.90290, 'OpenStreetMap / Mapcarta'),
  ('Shell Pegaso',                 'shell',         '2201', 'Aldea El Chiltepe, ruta hacia Yupiltepeque (RN-23), Jutiapa',            14.26803, -89.88313, 'Localizador oficial Shell Guatemala'),
  ('Texaco Jutiapa Centro',        'texaco',        '2201', 'Cerca de Estadio Winston Pineda Gudiel y Parque Infantil, Jutiapa',      14.29982, -89.89497, 'OpenStreetMap / Mapcarta'),
  ('Texaco El Progreso',           'texaco',        '2202', 'Cerca del Parque Central de El Progreso, Jutiapa',                       14.35665, -89.84777, 'OpenStreetMap / Mapcarta'),
  ('Uno Jutiapa',                  'uno',           '2201', 'Zona urbana, cerca de Canchas La Federal, Jutiapa',                      14.29660, -89.89903, 'OpenStreetMap / Mapcarta'),
  ('Puma Jutiapa Terminal',        'puma',          '2201', 'Cerca de Terminal de Buses Extraurbanos y Parque Club de Leones, Jutiapa', 14.29431, -89.90124, 'OpenStreetMap / Mapcarta (Plus Code 766G73VX+PG)'),
  ('Puma Ciudad Pedro de Alvarado','puma',          '2214', 'Frontera Ciudad Pedro de Alvarado, Moyuta, Jutiapa',                     13.88106, -90.09937, 'OpenStreetMap / Mapcarta'),
  ('Gasolinera Gaso Market',       'independiente', '2214', 'Moyuta, Jutiapa',                                                        14.04044, -90.07709, 'OpenStreetMap Node 5270440191')
) AS s(commercial_name, brand_slug, muni_ine, address, latitude, longitude, source_notes)
JOIN public.brands b ON b.slug = s.brand_slug
JOIN public.departments d ON d.ine_code = '22'
JOIN public.municipalities m ON m.ine_code = s.muni_ine
WHERE NOT EXISTS (
  SELECT 1 FROM public.stations ex
  WHERE ex.commercial_name = s.commercial_name AND ex.municipality_id = m.id
);

-- ==============================================================================
-- 7. LOS 18 REGISTROS PÚBLICOS DE REFERENCIA DEL MEM (OCT–DIC 2026)
-- ==============================================================================
INSERT INTO public.official_prices (
  fuel_type_id, department_id, municipality_id, price_kind, service_modality,
  price_gtq_gallon, original_price, original_unit, observed_at, published_at,
  data_source_id, source_url, notes, dedupe_hash
)
SELECT
  f.id,
  d.id,
  NULL,
  r.price_kind::public.official_price_kind,
  r.service_modality::public.service_modality,
  r.price_gtq_gallon,
  r.price_gtq_gallon,
  'GTQ/galón',
  r.observed_at::DATE,
  r.published_at::TIMESTAMPTZ,
  ds.id,
  'https://www.mem.gob.gt',
  r.notes,
  encode(
    digest(
      r.fuel_code || '|' || r.dept_ine || '|' || r.price_kind || '|' ||
      r.service_modality || '|' || r.observed_at || '|' || r.source_code || '|' ||
      to_char(r.price_gtq_gallon, 'FM999990.00'),
      'sha256'
    ),
    'hex'
  )
FROM (VALUES
  -- Jutiapa (dic 2026)
  ('superior', '22', 'monitored', 'full_service', 29.37, '2026-12-15', '2026-12-15T12:00:00-06:00', 'mem_dgh_monitored', 'Promedio departamental de referencia reportado para Jutiapa (dic 2026).'),
  ('regular',  '22', 'monitored', 'full_service', 26.78, '2026-12-15', '2026-12-15T12:00:00-06:00', 'mem_dgh_monitored', 'Promedio departamental de referencia reportado para Jutiapa (dic 2026).'),
  ('diesel',   '22', 'monitored', 'full_service', 35.48, '2026-12-15', '2026-12-15T12:00:00-06:00', 'mem_dgh_monitored', 'Promedio departamental de referencia reportado para Jutiapa (dic 2026).'),
  -- Guatemala autoservicio (dic 2026)
  ('superior', '01', 'reference', 'self_service', 28.49, '2026-12-15', '2026-12-15T12:00:00-06:00', 'mem_dgh_reference', 'Referencia pública MEM (autoservicio, área metropolitana, diciembre 2026).'),
  ('regular',  '01', 'reference', 'self_service', 25.99, '2026-12-15', '2026-12-15T12:00:00-06:00', 'mem_dgh_reference', 'Referencia pública MEM (autoservicio, área metropolitana, diciembre 2026).'),
  ('diesel',   '01', 'reference', 'self_service', 34.43, '2026-12-15', '2026-12-15T12:00:00-06:00', 'mem_dgh_reference', 'Referencia pública MEM (autoservicio, área metropolitana, diciembre 2026).'),
  -- Guatemala servicio completo (dic 2026)
  ('superior', '01', 'reference', 'full_service', 29.53, '2026-12-15', '2026-12-15T12:00:00-06:00', 'mem_dgh_reference', 'Referencia pública MEM (servicio completo, área metropolitana, diciembre 2026).'),
  ('regular',  '01', 'reference', 'full_service', 27.02, '2026-12-15', '2026-12-15T12:00:00-06:00', 'mem_dgh_reference', 'Referencia pública MEM (servicio completo, área metropolitana, diciembre 2026).'),
  ('diesel',   '01', 'reference', 'full_service', 35.45, '2026-12-15', '2026-12-15T12:00:00-06:00', 'mem_dgh_reference', 'Referencia pública MEM (servicio completo, área metropolitana, diciembre 2026).'),
  -- Histórico nov 2026
  ('superior', '01', 'monitored', 'self_service', 29.21, '2026-11-30', '2026-11-30T12:00:00-06:00', 'mem_dgh_monitored', 'Monitoreo público MEM al cierre de noviembre de 2026 (autoservicio).'),
  ('regular',  '01', 'monitored', 'self_service', 26.77, '2026-11-30', '2026-11-30T12:00:00-06:00', 'mem_dgh_monitored', 'Monitoreo público MEM al cierre de noviembre de 2026 (autoservicio).'),
  ('diesel',   '01', 'monitored', 'self_service', 37.37, '2026-11-30', '2026-11-30T12:00:00-06:00', 'mem_dgh_monitored', 'Monitoreo público MEM al cierre de noviembre de 2026 (autoservicio).'),
  -- Histórico oct 25, 2026
  ('superior', '01', 'reference', 'self_service', 34.19, '2026-10-25', '2026-10-25T12:00:00-06:00', 'mem_dgh_reference', 'Corte público de precios de referencia MEM al 25 de octubre de 2026.'),
  ('regular',  '01', 'reference', 'self_service', 31.69, '2026-10-25', '2026-10-25T12:00:00-06:00', 'mem_dgh_reference', 'Corte público de precios de referencia MEM al 25 de octubre de 2026.'),
  ('diesel',   '01', 'reference', 'self_service', 42.69, '2026-10-25', '2026-10-25T12:00:00-06:00', 'mem_dgh_reference', 'Corte público de precios de referencia MEM al 25 de octubre de 2026.'),
  -- Histórico oct 1, 2026
  ('superior', '01', 'monitored', 'self_service', 36.24, '2026-10-01', '2026-10-01T12:00:00-06:00', 'mem_dgh_monitored', 'Inicio de aplicación del Decreto 22-2026 (exención temporal IVA e IDP).'),
  ('regular',  '01', 'monitored', 'self_service', 34.96, '2026-10-01', '2026-10-01T12:00:00-06:00', 'mem_dgh_monitored', 'Inicio de aplicación del Decreto 22-2026 (exención temporal IVA e IDP).'),
  ('diesel',   '01', 'monitored', 'self_service', 42.94, '2026-10-01', '2026-10-01T12:00:00-06:00', 'mem_dgh_monitored', 'Inicio de aplicación del Decreto 22-2026 (exención temporal IVA e IDP).')
) AS r(fuel_code, dept_ine, price_kind, service_modality, price_gtq_gallon, observed_at, published_at, source_code, notes)
JOIN public.fuel_types f ON f.code = r.fuel_code
JOIN public.departments d ON d.ine_code = r.dept_ine
JOIN public.data_sources ds ON ds.code = r.source_code
ON CONFLICT (dedupe_hash) DO NOTHING;

-- ==============================================================================
-- 8. OPCIONAL: DARTE ROL DE ADMINISTRADOR DESPUÉS DE REGISTRARTE EN LA APP
-- ==============================================================================
-- Descomenta y reemplaza con tu correo registrado:
--
-- INSERT INTO public.user_roles (user_id, role)
-- SELECT id, 'admin'::public.app_role FROM public.profiles WHERE email = 'tu-correo@ejemplo.com'
-- ON CONFLICT (user_id, role) DO NOTHING;
--
-- UPDATE public.profiles
-- SET is_authorized_collaborator = TRUE
-- WHERE email = 'tu-correo@ejemplo.com';
