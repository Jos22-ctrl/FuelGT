import type { OfficialPriceKind } from '../../shared/types.ts';
import { normalizeFuelCode, normalizeServiceModality } from '../normalizers/fuel-normalizer.ts';
import { normalizePrice } from '../normalizers/price-normalizer.ts';
import type { NormalizedImportRow, RawExtractedRow } from '../types.ts';

function pickField(raw: Record<string, unknown>, candidates: string[]): unknown {
  const entries = Object.entries(raw);
  for (const candidate of candidates) {
    const target = candidate.toLowerCase();
    for (const [key, value] of entries) {
      const normalizedKey = key
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
      if (normalizedKey === target || normalizedKey.includes(target)) {
        if (value !== undefined && value !== null && String(value).trim() !== '') {
          return value;
        }
      }
    }
  }
  return null;
}

function normalizeOfficialPriceKind(input: unknown): OfficialPriceKind {
  const v = String(input ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (v.includes('min')) return 'minimum';
  if (v.includes('monit')) return 'monitored';
  if (v.includes('pub')) return 'published';
  return 'reference';
}

export function runNormalization(rows: RawExtractedRow[]): NormalizedImportRow[] {
  return rows.map(({ rowNumber, raw }) => {
    const fuelRaw = pickField(raw, ['combustible', 'fuel_code', 'fuel', 'producto', 'tipo']);
    const priceRaw = pickField(raw, ['precio', 'price_gtq_gallon', 'price', 'valor', 'monto']);
    const unitRaw = pickField(raw, ['unidad', 'original_unit', 'unit']);
    const modalityRaw = pickField(raw, ['modalidad', 'service_modality', 'servicio']);
    const deptRaw = pickField(raw, ['departamento', 'department', 'depto']);
    const munRaw = pickField(raw, ['municipio', 'municipality', 'muni']);
    const stationRaw = pickField(raw, ['estacion', 'station_name', 'station', 'gasolinera']);
    const brandRaw = pickField(raw, ['marca', 'brand']);
    const dateRaw = pickField(raw, ['fecha', 'observed_at', 'date', 'vigencia']);
    const kindRaw = pickField(raw, ['tipo_precio', 'price_kind', 'categoria']);
    const notesRaw = pickField(raw, ['notas', 'notes', 'observaciones']);

    const priceResult = normalizePrice(priceRaw, unitRaw);

    return {
      rowNumber,
      raw,
      fuel_code: normalizeFuelCode(fuelRaw),
      department_text: deptRaw ? String(deptRaw).trim() : null,
      municipality_text: munRaw ? String(munRaw).trim() : null,
      station_name: stationRaw ? String(stationRaw).trim() : null,
      brand_name: brandRaw ? String(brandRaw).trim() : null,
      price_kind: normalizeOfficialPriceKind(kindRaw),
      service_modality: normalizeServiceModality(modalityRaw),
      original_price: priceResult.original_price,
      original_unit: priceResult.original_unit,
      price_gtq_gallon: priceResult.price_gtq_gallon,
      observed_at: dateRaw ? String(dateRaw).trim() : null,
      notes: notesRaw ? String(notesRaw).trim().slice(0, 500) : null,
    };
  });
}
