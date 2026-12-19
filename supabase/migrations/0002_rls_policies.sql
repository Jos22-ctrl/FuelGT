-- ==============================================================================
-- FuelGT — Migración 0002: Políticas Row Level Security (RLS)
-- Principio de menor privilegio y verificación en base de datos
-- ==============================================================================

-- Funciones auxiliares SECURITY DEFINER (evitan recursión RLS en user_roles)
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

-- Activar RLS en todas las tablas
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

-- Catálogos públicos: lectura para todos, escritura solo admin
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

-- Precios oficiales y de estaciones: lectura pública, inserción admin (append-only)
CREATE POLICY "public_read_official_prices" ON public.official_prices FOR SELECT USING (TRUE);
CREATE POLICY "admin_insert_official_prices" ON public.official_prices FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "public_read_station_prices" ON public.station_prices FOR SELECT USING (TRUE);
CREATE POLICY "admin_insert_station_prices" ON public.station_prices FOR INSERT WITH CHECK (public.is_admin());

-- Perfiles: el usuario ve y edita solo sus datos básicos; no puede auto-autorizarse
CREATE POLICY "users_read_own_profile" ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "users_insert_own_profile" ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id AND is_authorized_collaborator = FALSE);
CREATE POLICY "users_update_own_profile" ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND is_authorized_collaborator = (SELECT p.is_authorized_collaborator FROM public.profiles p WHERE p.id = auth.uid()));
CREATE POLICY "admin_manage_profiles" ON public.profiles FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Roles: lectura propia o admin; gestión exclusiva de admin
CREATE POLICY "users_read_own_roles" ON public.user_roles FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());
CREATE POLICY "admin_manage_roles" ON public.user_roles FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Reportes comunitarios:
-- - Colaboradores autorizados crean reportes propios en estado 'pending'
-- - Usuarios leen sus propios reportes; admins leen todos
-- - Nadie puede auto-aprobarse; solo admins distintos al autor pueden revisar
CREATE POLICY "collab_insert_reports" ON public.price_reports FOR INSERT
  WITH CHECK (
    auth.uid() = reporter_id
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND public.is_authorized_collaborator()
  );

CREATE POLICY "read_own_or_admin_reports" ON public.price_reports FOR SELECT
  USING (auth.uid() = reporter_id OR public.is_admin());

CREATE POLICY "admin_review_reports" ON public.price_reports FOR UPDATE
  USING (public.is_admin() AND reporter_id <> auth.uid())
  WITH CHECK (public.is_admin() AND reporter_id <> auth.uid() AND reviewed_by = auth.uid());

-- Import jobs y auditoría: solo lectura/escritura administrativa
CREATE POLICY "admin_manage_import_jobs" ON public.import_jobs FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "admin_read_audit_logs" ON public.audit_logs FOR SELECT
  USING (public.is_admin());
CREATE POLICY "admin_insert_audit_logs" ON public.audit_logs FOR INSERT
  WITH CHECK (public.is_admin());

-- Bucket privado en Storage para evidencias fotográficas (opcional)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'report-evidence',
  'report-evidence',
  FALSE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "collab_upload_evidence" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'report-evidence'
    AND auth.role() = 'authenticated'
    AND public.is_authorized_collaborator()
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "read_own_or_admin_evidence" ON storage.objects FOR SELECT
  USING (
    bucket_id = 'report-evidence'
    AND (public.is_admin() OR (storage.foldername(name))[1] = auth.uid()::text)
  );
