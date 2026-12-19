import type { Brand, DataSource, Department, FuelType, Municipality } from './types.ts';

/**
 * Catálogos territoriales verificados de Guatemala (INE).
 * IMPORTANTE: Este archivo NO contiene estaciones inventadas, direcciones,
 * coordenadas de estaciones ni precios ficticios.
 */

export const INITIAL_FUEL_TYPES: FuelType[] = [
  {
    id: 'fuel-superior',
    code: 'superior',
    name: 'Gasolina superior',
    short_name: 'Superior',
    reference_unit: 'GTQ/galón',
    display_order: 1,
  },
  {
    id: 'fuel-regular',
    code: 'regular',
    name: 'Gasolina regular',
    short_name: 'Regular',
    reference_unit: 'GTQ/galón',
    display_order: 2,
  },
  {
    id: 'fuel-diesel',
    code: 'diesel',
    name: 'Diésel',
    short_name: 'Diésel',
    reference_unit: 'GTQ/galón',
    display_order: 3,
  },
];

export const INITIAL_DEPARTMENTS: Department[] = [
  { id: 'dep-01', ine_code: '01', name: 'Guatemala', slug: 'guatemala', region: 'Metropolitana', is_active: true },
  { id: 'dep-02', ine_code: '02', name: 'El Progreso', slug: 'el-progreso', region: 'Nororiente', is_active: false },
  { id: 'dep-03', ine_code: '03', name: 'Sacatepéquez', slug: 'sacatepequez', region: 'Central', is_active: false },
  { id: 'dep-04', ine_code: '04', name: 'Chimaltenango', slug: 'chimaltenango', region: 'Central', is_active: false },
  { id: 'dep-05', ine_code: '05', name: 'Escuintla', slug: 'escuintla', region: 'Central', is_active: false },
  { id: 'dep-06', ine_code: '06', name: 'Santa Rosa', slug: 'santa-rosa', region: 'Suroriente', is_active: false },
  { id: 'dep-07', ine_code: '07', name: 'Sololá', slug: 'solola', region: 'Suroccidente', is_active: false },
  { id: 'dep-08', ine_code: '08', name: 'Totonicapán', slug: 'totonicapan', region: 'Suroccidente', is_active: false },
  { id: 'dep-09', ine_code: '09', name: 'Quetzaltenango', slug: 'quetzaltenango', region: 'Suroccidente', is_active: false },
  { id: 'dep-10', ine_code: '10', name: 'Suchitepéquez', slug: 'suchitepequez', region: 'Suroccidente', is_active: false },
  { id: 'dep-11', ine_code: '11', name: 'Retalhuleu', slug: 'retalhuleu', region: 'Suroccidente', is_active: false },
  { id: 'dep-12', ine_code: '12', name: 'San Marcos', slug: 'san-marcos', region: 'Suroccidente', is_active: false },
  { id: 'dep-13', ine_code: '13', name: 'Huehuetenango', slug: 'huehuetenango', region: 'Noroccidente', is_active: false },
  { id: 'dep-14', ine_code: '14', name: 'Quiché', slug: 'quiche', region: 'Noroccidente', is_active: false },
  { id: 'dep-15', ine_code: '15', name: 'Baja Verapaz', slug: 'baja-verapaz', region: 'Norte', is_active: false },
  { id: 'dep-16', ine_code: '16', name: 'Alta Verapaz', slug: 'alta-verapaz', region: 'Norte', is_active: false },
  { id: 'dep-17', ine_code: '17', name: 'Petén', slug: 'peten', region: 'Petén', is_active: false },
  { id: 'dep-18', ine_code: '18', name: 'Izabal', slug: 'izabal', region: 'Nororiente', is_active: false },
  { id: 'dep-19', ine_code: '19', name: 'Zacapa', slug: 'zacapa', region: 'Nororiente', is_active: false },
  { id: 'dep-20', ine_code: '20', name: 'Chiquimula', slug: 'chiquimula', region: 'Nororiente', is_active: false },
  { id: 'dep-21', ine_code: '21', name: 'Jalapa', slug: 'jalapa', region: 'Suroriente', is_active: false },
  { id: 'dep-22', ine_code: '22', name: 'Jutiapa', slug: 'jutiapa', region: 'Suroriente', is_active: true },
];

/**
 * Los 17 municipios oficiales del departamento de Jutiapa (INE 2201–2217).
 * Las coordenadas municipales se dejan nulas hasta verificarlas desde cartografía oficial IGN/INE.
 */
export const INITIAL_JUTIAPA_MUNICIPALITIES: Municipality[] = [
  { id: 'mun-2201', department_id: 'dep-22', ine_code: '2201', name: 'Jutiapa', slug: 'jutiapa', is_cabecera: true, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2202', department_id: 'dep-22', ine_code: '2202', name: 'El Progreso', slug: 'el-progreso', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2203', department_id: 'dep-22', ine_code: '2203', name: 'Santa Catarina Mita', slug: 'santa-catarina-mita', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2204', department_id: 'dep-22', ine_code: '2204', name: 'Agua Blanca', slug: 'agua-blanca', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2205', department_id: 'dep-22', ine_code: '2205', name: 'Asunción Mita', slug: 'asuncion-mita', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2206', department_id: 'dep-22', ine_code: '2206', name: 'Yupiltepeque', slug: 'yupiltepeque', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2207', department_id: 'dep-22', ine_code: '2207', name: 'Atescatempa', slug: 'atescatempa', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2208', department_id: 'dep-22', ine_code: '2208', name: 'Jerez', slug: 'jerez', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2209', department_id: 'dep-22', ine_code: '2209', name: 'El Adelanto', slug: 'el-adelanto', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2210', department_id: 'dep-22', ine_code: '2210', name: 'Zapotitlán', slug: 'zapotitlan', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2211', department_id: 'dep-22', ine_code: '2211', name: 'Comapa', slug: 'comapa', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2212', department_id: 'dep-22', ine_code: '2212', name: 'Jalpatagua', slug: 'jalpatagua', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2213', department_id: 'dep-22', ine_code: '2213', name: 'Conguaco', slug: 'conguaco', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2214', department_id: 'dep-22', ine_code: '2214', name: 'Moyuta', slug: 'moyuta', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2215', department_id: 'dep-22', ine_code: '2215', name: 'Pasaco', slug: 'pasaco', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2216', department_id: 'dep-22', ine_code: '2216', name: 'San José Acatempa', slug: 'san-jose-acatempa', is_cabecera: false, latitude: null, longitude: null, is_active: true },
  { id: 'mun-2217', department_id: 'dep-22', ine_code: '2217', name: 'Quesada', slug: 'quesada', is_cabecera: false, latitude: null, longitude: null, is_active: true },
];

export const INITIAL_BRANDS: Brand[] = [
  { id: 'brand-shell', name: 'Shell', slug: 'shell', is_independent: false, website_url: 'https://www.shell.com.gt' },
  { id: 'brand-texaco', name: 'Texaco', slug: 'texaco', is_independent: false, website_url: null },
  { id: 'brand-uno', name: 'Uno', slug: 'uno', is_independent: false, website_url: 'https://www.uno.com.gt' },
  { id: 'brand-puma', name: 'Puma', slug: 'puma', is_independent: false, website_url: null },
  { id: 'brand-don-arturo', name: 'Don Arturo', slug: 'don-arturo', is_independent: false, website_url: 'https://somosdonarturo.gt' },
  { id: 'brand-independiente', name: 'Independiente', slug: 'independiente', is_independent: true, website_url: null },
];

export const INITIAL_DATA_SOURCES: DataSource[] = [
  {
    id: 'src-mem-ref',
    code: 'mem_dgh_reference',
    name: 'Precios de referencia semanales — DGH',
    institution: 'Ministerio de Energía y Minas de Guatemala (MEM)',
    kind: 'mem',
    source_url: 'https://www.mem.gob.gt',
    supported_formats: ['pdf', 'excel', 'csv'],
    automation_status: 'manual_only',
    limitations:
      'El MEM publica tablas periódicas en su portal institucional en formato PDF o Excel sin una API REST pública verificada. Usa el Data Engine para cargar los archivos oficiales.',
    is_active: true,
    last_synced_at: null,
  },
  {
    id: 'src-mem-mon',
    code: 'mem_dgh_monitored',
    name: 'Monitoreo de precios al consumidor — DGH / DIACO',
    institution: 'Ministerio de Energía y Minas / DIACO',
    kind: 'mem',
    source_url: 'https://www.mem.gob.gt',
    supported_formats: ['excel', 'csv', 'pdf'],
    automation_status: 'manual_only',
    limitations:
      'Publicación periódica tras operativos institucionales. FuelGT no realiza scraping indiscriminado y prioriza archivos descargados legítimamente.',
    is_active: true,
    last_synced_at: null,
  },
  {
    id: 'src-manual',
    code: 'manual_admin',
    name: 'Registro manual verificado',
    institution: 'Equipo editorial FuelGT',
    kind: 'manual',
    source_url: null,
    supported_formats: ['manual', 'csv'],
    automation_status: 'manual_only',
    limitations: 'Ingreso manual de datos respaldados por documentos oficiales o verificación presencial.',
    is_active: true,
    last_synced_at: null,
  },
  {
    id: 'src-community',
    code: 'community_collaborators',
    name: 'Reportes comunitarios de colaboradores',
    institution: 'Red de colaboradores FuelGT',
    kind: 'external',
    source_url: null,
    supported_formats: ['manual'],
    automation_status: 'semi_automated',
    limitations: 'Todos los reportes permanecen pendientes hasta aprobación de un administrador distinto al autor.',
    is_active: true,
    last_synced_at: null,
  },
];

export const JUTIAPA_MAP_CENTER: [number, number] = [14.2917, -89.8958];

export const LITER_TO_GALLON_FACTOR = 3.785411784;
