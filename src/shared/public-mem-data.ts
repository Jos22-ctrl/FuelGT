import type { FuelCode, OfficialPriceKind, ServiceModality } from './types.ts';

/**
 * Datos públicos de referencia del Ministerio de Energía y Minas de Guatemala (MEM)
 * recopilados de reportes públicos de la Dirección General de Hidrocarburos (DGH)
 * y prensa nacional (octubre – diciembre 2026), en el marco de los Decretos 22-2026
 * y 31-2026 (exención temporal de IVA e IDP).
 *
 * IMPORTANTE:
 * - Estos valores son exclusivamente PRECIOS OFICIALES / DE REFERENCIA.
 * - NO incluye estaciones individuales, direcciones ni coordenadas inventadas.
 * - Se conserva la fuente exacta y el carácter departamental/metropolitano de cada dato.
 */
export interface PublicMemReferenceSeed {
  fuel_code: FuelCode;
  department_id: string;
  municipality_id: string | null;
  price_kind: OfficialPriceKind;
  service_modality: ServiceModality;
  price_gtq_gallon: number;
  observed_at: string;
  published_at: string;
  data_source_id: string;
  source_url: string;
  notes: string;
}

export const PUBLIC_MEM_REFERENCE_RECORDS: PublicMemReferenceSeed[] = [
  // ---------------------------------------------------------------------------
  // 1. Departamento de Jutiapa — Promedio de referencia departamental (dic 2026)
  // ---------------------------------------------------------------------------
  {
    fuel_code: 'superior',
    department_id: 'dep-22',
    municipality_id: null,
    price_kind: 'monitored',
    service_modality: 'full_service',
    price_gtq_gallon: 29.37,
    observed_at: '2026-12-15',
    published_at: '2026-12-15T12:00:00-06:00',
    data_source_id: 'src-mem-mon',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Promedio departamental de referencia reportado para Jutiapa (dic 2026). Puede variar según estación y modalidad.',
  },
  {
    fuel_code: 'regular',
    department_id: 'dep-22',
    municipality_id: null,
    price_kind: 'monitored',
    service_modality: 'full_service',
    price_gtq_gallon: 26.78,
    observed_at: '2026-12-15',
    published_at: '2026-12-15T12:00:00-06:00',
    data_source_id: 'src-mem-mon',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Promedio departamental de referencia reportado para Jutiapa (dic 2026). Puede variar según estación y modalidad.',
  },
  {
    fuel_code: 'diesel',
    department_id: 'dep-22',
    municipality_id: null,
    price_kind: 'monitored',
    service_modality: 'full_service',
    price_gtq_gallon: 35.48,
    observed_at: '2026-12-15',
    published_at: '2026-12-15T12:00:00-06:00',
    data_source_id: 'src-mem-mon',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Promedio departamental de referencia reportado para Jutiapa (dic 2026). Puede variar según estación y modalidad.',
  },

  // ---------------------------------------------------------------------------
  // 2. Referencia MEM — Guatemala / Área Metropolitana (diciembre 2026)
  //    Autoservicio (Prensa Libre / MEM)
  // ---------------------------------------------------------------------------
  {
    fuel_code: 'superior',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'reference',
    service_modality: 'self_service',
    price_gtq_gallon: 28.49,
    observed_at: '2026-12-15',
    published_at: '2026-12-15T12:00:00-06:00',
    data_source_id: 'src-mem-ref',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Referencia pública MEM (autoservicio, área metropolitana, diciembre 2026). Exención temporal IVA/IDP.',
  },
  {
    fuel_code: 'regular',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'reference',
    service_modality: 'self_service',
    price_gtq_gallon: 25.99,
    observed_at: '2026-12-15',
    published_at: '2026-12-15T12:00:00-06:00',
    data_source_id: 'src-mem-ref',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Referencia pública MEM (autoservicio, área metropolitana, diciembre 2026). Exención temporal IVA/IDP.',
  },
  {
    fuel_code: 'diesel',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'reference',
    service_modality: 'self_service',
    price_gtq_gallon: 34.43,
    observed_at: '2026-12-15',
    published_at: '2026-12-15T12:00:00-06:00',
    data_source_id: 'src-mem-ref',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Referencia pública MEM (autoservicio, área metropolitana, diciembre 2026). Exención temporal IVA/IDP.',
  },

  // ---------------------------------------------------------------------------
  // 3. Referencia MEM — Guatemala / Área Metropolitana (diciembre 2026)
  //    Servicio completo (CRN Noticias / TV Azteca Guate / MEM)
  // ---------------------------------------------------------------------------
  {
    fuel_code: 'superior',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'reference',
    service_modality: 'full_service',
    price_gtq_gallon: 29.53,
    observed_at: '2026-12-15',
    published_at: '2026-12-15T12:00:00-06:00',
    data_source_id: 'src-mem-ref',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Referencia pública MEM (servicio completo, área metropolitana, diciembre 2026).',
  },
  {
    fuel_code: 'regular',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'reference',
    service_modality: 'full_service',
    price_gtq_gallon: 27.02,
    observed_at: '2026-12-15',
    published_at: '2026-12-15T12:00:00-06:00',
    data_source_id: 'src-mem-ref',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Referencia pública MEM (servicio completo, área metropolitana, diciembre 2026).',
  },
  {
    fuel_code: 'diesel',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'reference',
    service_modality: 'full_service',
    price_gtq_gallon: 35.45,
    observed_at: '2026-12-15',
    published_at: '2026-12-15T12:00:00-06:00',
    data_source_id: 'src-mem-ref',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Referencia pública MEM (servicio completo, área metropolitana, diciembre 2026).',
  },

  // ---------------------------------------------------------------------------
  // 4. Histórico público MEM — Cierre de noviembre 2026 (autoservicio)
  // ---------------------------------------------------------------------------
  {
    fuel_code: 'superior',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'monitored',
    service_modality: 'self_service',
    price_gtq_gallon: 29.21,
    observed_at: '2026-11-30',
    published_at: '2026-11-30T12:00:00-06:00',
    data_source_id: 'src-mem-mon',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Monitoreo público MEM al cierre de noviembre de 2026 (autoservicio, área metropolitana).',
  },
  {
    fuel_code: 'regular',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'monitored',
    service_modality: 'self_service',
    price_gtq_gallon: 26.77,
    observed_at: '2026-11-30',
    published_at: '2026-11-30T12:00:00-06:00',
    data_source_id: 'src-mem-mon',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Monitoreo público MEM al cierre de noviembre de 2026 (autoservicio, área metropolitana).',
  },
  {
    fuel_code: 'diesel',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'monitored',
    service_modality: 'self_service',
    price_gtq_gallon: 37.37,
    observed_at: '2026-11-30',
    published_at: '2026-11-30T12:00:00-06:00',
    data_source_id: 'src-mem-mon',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Monitoreo público MEM al cierre de noviembre de 2026 (autoservicio, área metropolitana).',
  },

  // ---------------------------------------------------------------------------
  // 5. Histórico público MEM — Corte 25 de octubre 2026 (autoservicio)
  // ---------------------------------------------------------------------------
  {
    fuel_code: 'superior',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'reference',
    service_modality: 'self_service',
    price_gtq_gallon: 34.19,
    observed_at: '2026-10-25',
    published_at: '2026-10-25T12:00:00-06:00',
    data_source_id: 'src-mem-ref',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Corte público de precios de referencia MEM al 25 de octubre de 2026 (autoservicio).',
  },
  {
    fuel_code: 'regular',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'reference',
    service_modality: 'self_service',
    price_gtq_gallon: 31.69,
    observed_at: '2026-10-25',
    published_at: '2026-10-25T12:00:00-06:00',
    data_source_id: 'src-mem-ref',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Corte público de precios de referencia MEM al 25 de octubre de 2026 (autoservicio).',
  },
  {
    fuel_code: 'diesel',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'reference',
    service_modality: 'self_service',
    price_gtq_gallon: 42.69,
    observed_at: '2026-10-25',
    published_at: '2026-10-25T12:00:00-06:00',
    data_source_id: 'src-mem-ref',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Corte público de precios de referencia MEM al 25 de octubre de 2026 (autoservicio).',
  },

  // ---------------------------------------------------------------------------
  // 6. Histórico público MEM — Inicio Decreto 22-2026 (1 de octubre 2026)
  // ---------------------------------------------------------------------------
  {
    fuel_code: 'superior',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'monitored',
    service_modality: 'self_service',
    price_gtq_gallon: 36.24,
    observed_at: '2026-10-01',
    published_at: '2026-10-01T12:00:00-06:00',
    data_source_id: 'src-mem-mon',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Inicio de aplicación del Decreto 22-2026 (exención temporal de IVA e IDP), autoservicio.',
  },
  {
    fuel_code: 'regular',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'monitored',
    service_modality: 'self_service',
    price_gtq_gallon: 34.96,
    observed_at: '2026-10-01',
    published_at: '2026-10-01T12:00:00-06:00',
    data_source_id: 'src-mem-mon',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Inicio de aplicación del Decreto 22-2026 (exención temporal de IVA e IDP), autoservicio.',
  },
  {
    fuel_code: 'diesel',
    department_id: 'dep-01',
    municipality_id: null,
    price_kind: 'monitored',
    service_modality: 'self_service',
    price_gtq_gallon: 42.94,
    observed_at: '2026-10-01',
    published_at: '2026-10-01T12:00:00-06:00',
    data_source_id: 'src-mem-mon',
    source_url: 'https://www.mem.gob.gt',
    notes: 'Inicio de aplicación del Decreto 22-2026 (exención temporal de IVA e IDP), autoservicio.',
  },
];

export const PUBLIC_MEM_DATA_CONTEXT = {
  source_institution: 'Ministerio de Energía y Minas de Guatemala (MEM — DGH)',
  last_verified_date: '2026-12-15',
  fiscal_context: 'Decretos 22-2026 y 31-2026 (exención temporal de IVA e IDP)',
  portal_url: 'https://www.mem.gob.gt',
};
