-- ==============================================================================
-- FuelGT — Migración 0003: Catálogos territoriales oficiales (INE Guatemala)
-- IMPORTANTE: Este seed NO inserta estaciones, direcciones, coordenadas ni precios
-- ficticios. Solo carga catálogos territoriales, marcas, combustibles y fuentes.
-- ==============================================================================

-- 1. Tipos de combustible oficiales
INSERT INTO public.fuel_types (code, name, short_name, reference_unit, display_order) VALUES
  ('superior', 'Gasolina superior', 'Superior', 'GTQ/galón', 1),
  ('regular',  'Gasolina regular',  'Regular',  'GTQ/galón', 2),
  ('diesel',   'Diésel',            'Diésel',   'GTQ/galón', 3)
ON CONFLICT (code) DO NOTHING;

-- 2. Los 22 departamentos de Guatemala (codificación oficial INE)
--    Solo Jutiapa (22) inicia activo en la Fase 1.
INSERT INTO public.departments (ine_code, name, slug, region, is_active) VALUES
  ('01', 'Guatemala',       'guatemala',       'Metropolitana', FALSE),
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

-- 3. Los 17 municipios oficiales del departamento de Jutiapa (INE 2201–2217)
INSERT INTO public.municipalities (department_id, ine_code, name, slug, is_cabecera)
SELECT d.id, m.ine_code, m.name, m.slug, m.is_cabecera
FROM public.departments d
CROSS JOIN (VALUES
  ('2201', 'Jutiapa',            'jutiapa',            TRUE),
  ('2202', 'El Progreso',        'el-progreso',        FALSE),
  ('2203', 'Santa Catarina Mita','santa-catarina-mita',FALSE),
  ('2204', 'Agua Blanca',        'agua-blanca',        FALSE),
  ('2205', 'Asunción Mita',      'asuncion-mita',      FALSE),
  ('2206', 'Yupiltepeque',       'yupiltepeque',       FALSE),
  ('2207', 'Atescatempa',        'atescatempa',        FALSE),
  ('2208', 'Jerez',              'jerez',              FALSE),
  ('2209', 'El Adelanto',        'el-adelanto',        FALSE),
  ('2210', 'Zapotitlán',         'zapotitlan',         FALSE),
  ('2211', 'Comapa',             'comapa',             FALSE),
  ('2212', 'Jalpatagua',         'jalpatagua',         FALSE),
  ('2213', 'Conguaco',           'conguaco',           FALSE),
  ('2214', 'Moyuta',             'moyuta',             FALSE),
  ('2215', 'Pasaco',             'pasaco',             FALSE),
  ('2216', 'San José Acatempa',  'san-jose-acatempa',  FALSE),
  ('2217', 'Quesada',            'quesada',            FALSE)
) AS m(ine_code, name, slug, is_cabecera)
WHERE d.ine_code = '22'
ON CONFLICT (ine_code) DO NOTHING;

-- 4. Marcas habituales en el mercado guatemalteco
INSERT INTO public.brands (name, slug, is_independent) VALUES
  ('Shell',         'shell',         FALSE),
  ('Texaco',        'texaco',        FALSE),
  ('Uno',           'uno',           FALSE),
  ('Puma',          'puma',          FALSE),
  ('Don Arturo',    'don-arturo',    FALSE),
  ('Independiente', 'independiente', TRUE)
ON CONFLICT (slug) DO NOTHING;

-- 5. Fuentes de datos registradas (sin inventar endpoints inexistentes)
INSERT INTO public.data_sources (code, name, institution, kind, source_url, supported_formats, automation_status, limitations) VALUES
  (
    'mem_dgh_reference',
    'Precios de referencia semanales — DGH',
    'Ministerio de Energía y Minas de Guatemala (MEM)',
    'mem',
    'https://www.mem.gob.gt',
    ARRAY['pdf', 'excel', 'csv'],
    'manual_only',
    'El MEM publica tablas periódicas en PDF/Excel desde su portal institucional y no expone una API REST pública verificada. Requiere descarga e importación mediante el Data Engine o carga administrativa.'
  ),
  (
    'mem_dgh_monitored',
    'Monitoreo de precios al consumidor — DGH / DIACO',
    'Ministerio de Energía y Minas / DIACO',
    'mem',
    'https://www.mem.gob.gt',
    ARRAY['excel', 'csv', 'pdf'],
    'manual_only',
    'Publicación sujeta a operativos de verificación y reportes institucionales. No se realiza scraping indiscriminado.'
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
