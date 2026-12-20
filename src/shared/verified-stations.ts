/**
 * Estaciones de servicio verificadas públicamente en el departamento de Jutiapa
 * a partir de datos de OpenStreetMap / Mapcarta y localizador oficial Shell.
 *
 * IMPORTANTE:
 * - NO incluye precios individuales inventados.
 * - Todas las coordenadas corresponden a ubicaciones públicas verificadas.
 */
export interface VerifiedStationSeed {
  id: string;
  commercial_name: string;
  brand_id: string;
  department_id: string;
  municipality_id: string;
  address: string;
  latitude: number;
  longitude: number;
  coordinates_verified: boolean;
  source_notes: string;
}

export const VERIFIED_JUTIAPA_STATIONS: VerifiedStationSeed[] = [
  {
    id: 'sta-osm-shell-estadio',
    commercial_name: 'Shell Estadio Jutiapa',
    brand_id: 'brand-shell',
    department_id: 'dep-22',
    municipality_id: 'mun-2201',
    address: 'Área urbana, cerca del Estadio Winston Pineda Gudiel, Jutiapa',
    latitude: 14.30015,
    longitude: -89.8939,
    coordinates_verified: true,
    source_notes: 'OpenStreetMap Node 12394650928 / Mapcarta',
  },
  {
    id: 'sta-osm-shell-terminal',
    commercial_name: 'Shell Terminal de Buses',
    brand_id: 'brand-shell',
    department_id: 'dep-22',
    municipality_id: 'mun-2201',
    address: 'Inmediaciones Terminal de Buses Extraurbanos, Jutiapa',
    latitude: 14.29371,
    longitude: -89.9029,
    coordinates_verified: true,
    source_notes: 'OpenStreetMap / Mapcarta',
  },
  {
    id: 'sta-shell-pegaso',
    commercial_name: 'Shell Pegaso',
    brand_id: 'brand-shell',
    department_id: 'dep-22',
    municipality_id: 'mun-2201',
    address: 'Aldea El Chiltepe, ruta hacia Yupiltepeque (RN-23), Jutiapa',
    latitude: 14.26803,
    longitude: -89.88313,
    coordinates_verified: true,
    source_notes: 'Localizador oficial Shell Guatemala',
  },
  {
    id: 'sta-osm-texaco-jutiapa',
    commercial_name: 'Texaco Jutiapa Centro',
    brand_id: 'brand-texaco',
    department_id: 'dep-22',
    municipality_id: 'mun-2201',
    address: 'Cerca de Estadio Winston Pineda Gudiel y Parque Infantil, Jutiapa',
    latitude: 14.29982,
    longitude: -89.89497,
    coordinates_verified: true,
    source_notes: 'OpenStreetMap / Mapcarta',
  },
  {
    id: 'sta-osm-texaco-progreso',
    commercial_name: 'Texaco El Progreso',
    brand_id: 'brand-texaco',
    department_id: 'dep-22',
    municipality_id: 'mun-2202',
    address: 'Cerca del Parque Central de El Progreso, Jutiapa',
    latitude: 14.35665,
    longitude: -89.84777,
    coordinates_verified: true,
    source_notes: 'OpenStreetMap / Mapcarta',
  },
  {
    id: 'sta-osm-uno-federal',
    commercial_name: 'Uno Jutiapa',
    brand_id: 'brand-uno',
    department_id: 'dep-22',
    municipality_id: 'mun-2201',
    address: 'Zona urbana, cerca de Canchas La Federal, Jutiapa',
    latitude: 14.2966,
    longitude: -89.89903,
    coordinates_verified: true,
    source_notes: 'OpenStreetMap / Mapcarta',
  },
  {
    id: 'sta-osm-puma-terminal',
    commercial_name: 'Puma Jutiapa Terminal',
    brand_id: 'brand-puma',
    department_id: 'dep-22',
    municipality_id: 'mun-2201',
    address: 'Cerca de Terminal de Buses Extraurbanos y Parque Club de Leones, Jutiapa',
    latitude: 14.29431,
    longitude: -89.90124,
    coordinates_verified: true,
    source_notes: 'OpenStreetMap / Mapcarta (Plus Code 766G73VX+PG)',
  },
  {
    id: 'sta-osm-puma-frontera',
    commercial_name: 'Puma Ciudad Pedro de Alvarado',
    brand_id: 'brand-puma',
    department_id: 'dep-22',
    municipality_id: 'mun-2214',
    address: 'Frontera Ciudad Pedro de Alvarado, Moyuta, Jutiapa',
    latitude: 13.88106,
    longitude: -90.09937,
    coordinates_verified: true,
    source_notes: 'OpenStreetMap / Mapcarta',
  },
  {
    id: 'sta-osm-gaso-market',
    commercial_name: 'Gasolinera Gaso Market',
    brand_id: 'brand-independiente',
    department_id: 'dep-22',
    municipality_id: 'mun-2214',
    address: 'Moyuta, Jutiapa',
    latitude: 14.04044,
    longitude: -90.07709,
    coordinates_verified: true,
    source_notes: 'OpenStreetMap Node 5270440191',
  },
];

export const BRAND_MAP_COLORS: Record<string, { color: string; short: string; label: string }> = {
  'brand-shell': { color: '#DD1D21', short: 'S', label: 'Shell' },
  'brand-texaco': { color: '#DC1E26', short: 'T', label: 'Texaco' },
  'brand-uno': { color: '#007A3D', short: 'U', label: 'Uno' },
  'brand-puma': { color: '#C8102E', short: 'P', label: 'Puma' },
  'brand-don-arturo': { color: '#B45309', short: 'I', label: 'Don Arturo' },
  'brand-independiente': { color: '#475569', short: 'I', label: 'Independiente' },
};

/**
 * Fallback visual para estaciones muy pequeñas o marcas no listadas.
 */
export const SMALL_STATION_FALLBACK_BRAND = {
  color: '#64748B',
  short: 'G',
  label: 'Gasolinera',
};
