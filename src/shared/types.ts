/**
 * FuelGT — Shared domain types (Frontend + Backend + Data Engine)
 * Moneda: GTQ (Quetzal guatemalteco)
 * Zona horaria de referencia: America/Guatemala
 */

export type AppRole = 'public' | 'collaborator' | 'admin';

export type TrustLabel = 'OFFICIAL' | 'VERIFIED' | 'REPORTED' | 'OUTDATED';

export type FuelCode = 'superior' | 'regular' | 'diesel';

export type ServiceModality = 'self_service' | 'full_service' | 'unspecified';

export type OfficialPriceKind = 'published' | 'reference' | 'monitored' | 'minimum';

export type ReportStatus = 'pending' | 'under_review' | 'approved' | 'rejected';

export type SourceKind = 'mem' | 'external' | 'manual';

export type ImportFormat = 'csv' | 'excel' | 'pdf' | 'api' | 'manual';

export type ImportStatus =
  | 'pending'
  | 'running'
  | 'completed'
  | 'completed_with_errors'
  | 'failed';

export type PersistenceMode = 'supabase' | 'local_preview';

export interface Department {
  id: string;
  ine_code: string;
  name: string;
  slug: string;
  region: string;
  is_active: boolean;
}

export interface Municipality {
  id: string;
  department_id: string;
  ine_code: string;
  name: string;
  slug: string;
  is_cabecera: boolean;
  latitude: number | null;
  longitude: number | null;
  is_active: boolean;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  is_independent: boolean;
  website_url: string | null;
}

export interface FuelType {
  id: string;
  code: FuelCode;
  name: string;
  short_name: string;
  reference_unit: string;
  display_order: number;
}

export interface DataSource {
  id: string;
  code: string;
  name: string;
  institution: string;
  kind: SourceKind;
  source_url: string | null;
  supported_formats: ImportFormat[];
  automation_status: 'automated' | 'semi_automated' | 'manual_only' | 'unavailable';
  limitations: string | null;
  is_active: boolean;
  last_synced_at: string | null;
}

export interface Station {
  id: string;
  commercial_name: string;
  brand_id: string;
  brand_name?: string;
  department_id: string;
  department_name?: string;
  municipality_id: string;
  municipality_name?: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  coordinates_verified: boolean;
  is_active: boolean;
  source_notes: string | null;
  created_at: string;
  updated_at: string;
  latest_prices?: Partial<Record<FuelCode, StationPriceRecord>>;
}

export interface OfficialPriceRecord {
  id: string;
  fuel_type_id: string;
  fuel_code: FuelCode;
  fuel_name: string;
  department_id: string | null;
  department_name: string | null;
  municipality_id: string | null;
  municipality_name: string | null;
  price_kind: OfficialPriceKind;
  service_modality: ServiceModality;
  price_gtq_gallon: number;
  original_price: number;
  original_unit: string;
  observed_at: string;
  published_at: string | null;
  data_source_id: string;
  source_name: string;
  source_institution: string;
  source_url: string | null;
  import_job_id: string | null;
  notes: string | null;
  trust_label: TrustLabel;
  is_outdated: boolean;
  created_at: string;
}

export interface StationPriceRecord {
  id: string;
  station_id: string;
  station_name: string;
  brand_id: string;
  brand_name: string;
  department_id: string;
  department_name: string;
  municipality_id: string;
  municipality_name: string;
  fuel_type_id: string;
  fuel_code: FuelCode;
  fuel_name: string;
  service_modality: ServiceModality;
  price_gtq_gallon: number;
  original_price: number;
  original_unit: string;
  observed_at: string;
  data_source_id: string | null;
  source_name: string;
  price_report_id: string | null;
  verification_state: 'verified' | 'reported';
  trust_label: TrustLabel;
  is_outdated: boolean;
  notes: string | null;
  created_at: string;
}

export interface PriceReport {
  id: string;
  reporter_id: string;
  reporter_name: string;
  reporter_email: string;
  station_id: string | null;
  station_name: string | null;
  proposed_station_name: string | null;
  proposed_brand_id: string | null;
  brand_name: string | null;
  department_id: string;
  department_name: string;
  municipality_id: string;
  municipality_name: string;
  fuel_type_id: string;
  fuel_code: FuelCode;
  fuel_name: string;
  service_modality: ServiceModality;
  price_gtq_gallon: number;
  original_price: number;
  original_unit: string;
  observed_at: string;
  evidence_url: string | null;
  notes: string | null;
  status: ReportStatus;
  reviewed_by: string | null;
  reviewer_name: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ImportJobError {
  row: number;
  field: string;
  message: string;
  raw?: Record<string, unknown>;
}

export interface ImportJob {
  id: string;
  data_source_id: string | null;
  source_name: string;
  source_url: string | null;
  file_name: string | null;
  file_hash: string | null;
  document_type: ImportFormat;
  status: ImportStatus;
  published_at: string | null;
  extracted_at: string;
  completed_at: string | null;
  rows_total: number;
  rows_valid: number;
  rows_inserted: number;
  rows_duplicates: number;
  rows_rejected: number;
  errors_json: ImportJobError[];
  executed_by: string | null;
  executed_by_name: string | null;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  organization: string | null;
  roles: AppRole[];
  is_authorized_collaborator: boolean;
  department_id: string | null;
  created_at: string;
}

export interface UserDirectoryItem extends AuthUser {
  reports_count: number;
}

export interface SystemStatus {
  persistence_mode: PersistenceMode;
  supabase_configured: boolean;
  admin_initialized: boolean;
  requires_admin_bootstrap: boolean;
  timezone: string;
  currency: string;
  outdated_policy_days: {
    official: number;
    station: number;
  };
  counts: {
    departments: number;
    municipalities: number;
    stations: number;
    official_prices: number;
    station_prices: number;
    pending_reports: number;
    import_jobs: number;
  };
  last_official_update: string | null;
  last_station_update: string | null;
}

export interface FuelSummaryItem {
  fuel_code: FuelCode;
  fuel_name: string;
  official_latest: OfficialPriceRecord | null;
  official_previous: OfficialPriceRecord | null;
  official_variation_gtq: number | null;
  official_variation_pct: number | null;
  station_min: StationPriceRecord | null;
  station_max: StationPriceRecord | null;
  station_sample_count: number;
}

export interface StatisticsResponse {
  department_id: string | null;
  municipality_id: string | null;
  fuel_summary: FuelSummaryItem[];
  official_series: Array<{
    observed_at: string;
    superior: number | null;
    regular: number | null;
    diesel: number | null;
  }>;
  station_series: Array<{
    observed_at: string;
    superior_min: number | null;
    regular_min: number | null;
    diesel_min: number | null;
    superior_max: number | null;
    regular_max: number | null;
    diesel_max: number | null;
  }>;
  municipality_comparison: Array<{
    municipality_id: string;
    municipality_name: string;
    superior_official: number | null;
    regular_official: number | null;
    diesel_official: number | null;
    superior_station_min: number | null;
    regular_station_min: number | null;
    diesel_station_min: number | null;
    stations_count: number;
  }>;
  trends: Array<{
    fuel_code: FuelCode;
    fuel_name: string;
    direction: 'up' | 'down' | 'flat' | 'no_data';
    delta_gtq: number | null;
    delta_pct: number | null;
    period_start: string | null;
    period_end: string | null;
  }>;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface CommunityFuelPriceView {
  fuel_code: FuelCode;
  mem_price_gtq_gallon: number | null;
  display_source: 'MEM' | 'COMUNIDAD';
  display_price_gtq_gallon: number | null;
  delta_vs_mem_gtq: number | null;
  has_consensus: boolean;
  is_tie: boolean;
  tie_prices: number[];
  active_votes_count: number;
  leading_price_gtq_gallon: number | null;
  leading_votes_count: number;
  min_votes_required: number;
  window_days: number;
  tolerance_gtq: number;
  last_vote_at: string | null;
  my_vote_price_gtq_gallon: number | null;
}

export interface StationCommunityPriceResponse {
  station_id: string;
  department_id: string;
  mem_observed_at: string | null;
  consensus_min_votes: number;
  window_days: number;
  tolerance_gtq: number;
  fuels: Record<FuelCode, CommunityFuelPriceView>;
}
