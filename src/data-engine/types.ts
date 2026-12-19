import type {
  Department,
  FuelCode,
  ImportFormat,
  ImportJobError,
  Municipality,
  OfficialPriceKind,
  ServiceModality,
  Station,
} from '../shared/types.ts';

export type ImportTarget = 'official_prices' | 'station_prices';

export interface RawExtractedRow {
  rowNumber: number;
  raw: Record<string, unknown>;
}

export interface NormalizedImportRow {
  rowNumber: number;
  raw: Record<string, unknown>;
  fuel_code: FuelCode | null;
  department_text: string | null;
  municipality_text: string | null;
  station_name: string | null;
  brand_name: string | null;
  price_kind: OfficialPriceKind;
  service_modality: ServiceModality;
  original_price: number | null;
  original_unit: string;
  price_gtq_gallon: number | null;
  observed_at: string | null;
  notes: string | null;
}

export interface ValidatedImportRow {
  rowNumber: number;
  fuel_code: FuelCode;
  department_id: string | null;
  municipality_id: string | null;
  station_id: string | null;
  price_kind: OfficialPriceKind;
  service_modality: ServiceModality;
  original_price: number;
  original_unit: string;
  price_gtq_gallon: number;
  observed_at: string;
  notes: string | null;
  dedupe_hash: string;
}

export interface PipelineContext {
  target: ImportTarget;
  format: ImportFormat;
  data_source_id: string;
  source_url: string | null;
  published_at: string | null;
  file_name: string | null;
  departments: Department[];
  municipalities: Municipality[];
  stations: Station[];
  existingHashes: Set<string>;
}

export interface PipelineRunResult {
  file_hash: string;
  rows_total: number;
  rows_valid: number;
  rows_duplicates: number;
  rows_rejected: number;
  valid_rows: ValidatedImportRow[];
  errors: ImportJobError[];
}
