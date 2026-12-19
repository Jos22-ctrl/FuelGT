-- ==============================================================================
-- FuelGT — Migración 0001: Esquema inicial relacional (PostgreSQL / Supabase)
-- Zona horaria de referencia: America/Guatemala
-- Moneda: GTQ (quetzal guatemalteco) · Unidad base: Q/galón
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enumeraciones controladas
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

-- ------------------------------------------------------------------------------
-- 1. Catálogo geográfico (INE Guatemala — 22 departamentos y sus municipios)
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 2. Marcas y tipos de combustible
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 3. Perfiles y roles de usuario (vinculados a auth.users de Supabase)
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 4. Estaciones de servicio (SIN datos inventados; solo registros verificados)
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 5. Fuentes de datos y trabajos de importación (Data Engine)
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 6. Precios OFICIALES (sistema independiente, historial inmutable append-only)
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 7. Reportes comunitarios de colaboradores
-- ------------------------------------------------------------------------------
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
  -- Regla crítica: un colaborador nunca puede aprobar sus propios reportes
  CONSTRAINT chk_no_self_review CHECK (reviewed_by IS NULL OR reviewed_by <> reporter_id)
);

CREATE INDEX IF NOT EXISTS idx_price_reports_status ON public.price_reports(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_price_reports_reporter ON public.price_reports(reporter_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 8. Precios INDIVIDUALES de estaciones (append-only, separados de oficiales)
-- ------------------------------------------------------------------------------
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

-- ------------------------------------------------------------------------------
-- 9. Registro de auditoría administrativa (inmutable)
-- ------------------------------------------------------------------------------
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

-- Trigger para actualizar updated_at automáticamente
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
