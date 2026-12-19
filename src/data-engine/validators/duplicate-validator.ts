import crypto from 'node:crypto';

export function buildOfficialDedupeHash(input: {
  fuel_code: string;
  department_id: string | null;
  municipality_id: string | null;
  price_kind: string;
  service_modality: string;
  observed_at: string;
  data_source_id: string;
  price_gtq_gallon: number;
}): string {
  const payload = [
    'official',
    input.fuel_code,
    input.department_id ?? 'nacional',
    input.municipality_id ?? 'cabecera',
    input.price_kind,
    input.service_modality,
    input.observed_at,
    input.data_source_id,
    input.price_gtq_gallon.toFixed(2),
  ].join('|');
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function buildStationDedupeHash(input: {
  station_id: string;
  fuel_code: string;
  service_modality: string;
  observed_at: string;
  price_gtq_gallon: number;
}): string {
  const payload = [
    'station',
    input.station_id,
    input.fuel_code,
    input.service_modality,
    input.observed_at,
    input.price_gtq_gallon.toFixed(2),
  ].join('|');
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function isDuplicateHash(hash: string, existingHashes: Set<string>): boolean {
  return existingHashes.has(hash);
}
