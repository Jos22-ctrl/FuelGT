import type { ImportJobError } from '../../shared/types.ts';
import { normalizeLocationText } from '../normalizers/municipality-normalizer.ts';
import { validateAndNormalizeDate } from '../validators/date-validator.ts';
import {
  buildOfficialDedupeHash,
  buildStationDedupeHash,
  isDuplicateHash,
} from '../validators/duplicate-validator.ts';
import { validateAndResolveLocation } from '../validators/location-validator.ts';
import { validatePriceGtqGallon } from '../validators/price-validator.ts';
import type {
  NormalizedImportRow,
  PipelineContext,
  ValidatedImportRow,
} from '../types.ts';

export interface ValidationStageOutput {
  validRows: ValidatedImportRow[];
  duplicates: number;
  errors: ImportJobError[];
}

export function runValidation(
  rows: NormalizedImportRow[],
  ctx: PipelineContext
): ValidationStageOutput {
  const validRows: ValidatedImportRow[] = [];
  const errors: ImportJobError[] = [];
  const seenHashes = new Set<string>(ctx.existingHashes);
  let duplicates = 0;

  for (const row of rows) {
    if (!row.fuel_code) {
      errors.push({
        row: row.rowNumber,
        field: 'combustible',
        message: 'Tipo de combustible no válido (usa superior, regular o diésel).',
        raw: row.raw,
      });
      continue;
    }

    const priceCheck = validatePriceGtqGallon(row.price_gtq_gallon);
    if (!priceCheck.valid || row.price_gtq_gallon === null || row.original_price === null) {
      errors.push({
        row: row.rowNumber,
        field: 'precio',
        message: priceCheck.error ?? 'Precio inválido.',
        raw: row.raw,
      });
      continue;
    }

    const dateCheck = validateAndNormalizeDate(row.observed_at);
    if (!dateCheck.valid || !dateCheck.normalizedDate) {
      errors.push({
        row: row.rowNumber,
        field: 'fecha',
        message: dateCheck.error ?? 'Fecha inválida.',
        raw: row.raw,
      });
      continue;
    }

    if (ctx.target === 'official_prices') {
      const loc = validateAndResolveLocation(
        row.department_text,
        row.municipality_text,
        ctx.departments,
        ctx.municipalities
      );
      if (loc.error) {
        errors.push({
          row: row.rowNumber,
          field: 'ubicacion',
          message: loc.error,
          raw: row.raw,
        });
        continue;
      }

      const dedupe_hash = buildOfficialDedupeHash({
        fuel_code: row.fuel_code,
        department_id: loc.department?.id ?? null,
        municipality_id: loc.municipality?.id ?? null,
        price_kind: row.price_kind,
        service_modality: row.service_modality,
        observed_at: dateCheck.normalizedDate,
        data_source_id: ctx.data_source_id,
        price_gtq_gallon: row.price_gtq_gallon,
      });

      if (isDuplicateHash(dedupe_hash, seenHashes)) {
        duplicates++;
        continue;
      }
      seenHashes.add(dedupe_hash);

      validRows.push({
        rowNumber: row.rowNumber,
        fuel_code: row.fuel_code,
        department_id: loc.department?.id ?? null,
        municipality_id: loc.municipality?.id ?? null,
        station_id: null,
        price_kind: row.price_kind,
        service_modality: row.service_modality,
        original_price: row.original_price,
        original_unit: row.original_unit,
        price_gtq_gallon: row.price_gtq_gallon,
        observed_at: dateCheck.normalizedDate,
        notes: row.notes,
        dedupe_hash,
      });
    } else {
      if (!row.station_name) {
        errors.push({
          row: row.rowNumber,
          field: 'estacion',
          message: 'Nombre de estación requerido para importar precios individuales.',
          raw: row.raw,
        });
        continue;
      }

      const stationKey = normalizeLocationText(row.station_name);
      const station = ctx.stations.find(
        (s) => normalizeLocationText(s.commercial_name) === stationKey
      );
      if (!station) {
        errors.push({
          row: row.rowNumber,
          field: 'estacion',
          message: `Estación "${row.station_name}" no está registrada en el catálogo verificado.`,
          raw: row.raw,
        });
        continue;
      }

      const dedupe_hash = buildStationDedupeHash({
        station_id: station.id,
        fuel_code: row.fuel_code,
        service_modality: row.service_modality,
        observed_at: dateCheck.normalizedDate,
        price_gtq_gallon: row.price_gtq_gallon,
      });

      if (isDuplicateHash(dedupe_hash, seenHashes)) {
        duplicates++;
        continue;
      }
      seenHashes.add(dedupe_hash);

      validRows.push({
        rowNumber: row.rowNumber,
        fuel_code: row.fuel_code,
        department_id: station.department_id,
        municipality_id: station.municipality_id,
        station_id: station.id,
        price_kind: 'reference',
        service_modality: row.service_modality,
        original_price: row.original_price,
        original_unit: row.original_unit,
        price_gtq_gallon: row.price_gtq_gallon,
        observed_at: dateCheck.normalizedDate,
        notes: row.notes,
        dedupe_hash,
      });
    }
  }

  return { validRows, duplicates, errors };
}
