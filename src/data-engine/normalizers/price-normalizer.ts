import { LITER_TO_GALLON_FACTOR } from '../../shared/catalogs.ts';

export interface NormalizedPriceResult {
  original_price: number | null;
  original_unit: string;
  price_gtq_gallon: number | null;
}

/**
 * Convierte cadenas monetarias ("Q 31.49", "31,49", "Q.29.80") a número
 * y normaliza a GTQ/galón conservando la unidad original.
 */
export function normalizePrice(rawValue: unknown, rawUnit?: unknown): NormalizedPriceResult {
  const cleanedUnit = String(rawUnit ?? 'GTQ/galón').trim().toLowerCase();
  const isLiter = cleanedUnit.includes('litro') || cleanedUnit === 'l' || cleanedUnit.includes('/l');
  const original_unit = isLiter ? 'GTQ/litro' : 'GTQ/galón';

  if (rawValue === null || rawValue === undefined || String(rawValue).trim() === '') {
    return { original_price: null, original_unit, price_gtq_gallon: null };
  }

  let numericText = String(rawValue)
    .replace(/gtq|quetzales|q\.?|galon|galón|litro|\s/gi, '')
    .trim();

  // Soportar coma decimal si no existe punto
  if (numericText.includes(',') && !numericText.includes('.')) {
    numericText = numericText.replace(',', '.');
  } else {
    numericText = numericText.replace(/,/g, '');
  }

  const parsed = Number(numericText);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return { original_price: null, original_unit, price_gtq_gallon: null };
  }

  const gallonPrice = isLiter ? parsed * LITER_TO_GALLON_FACTOR : parsed;
  return {
    original_price: Number(parsed.toFixed(4)),
    original_unit,
    price_gtq_gallon: Number(gallonPrice.toFixed(2)),
  };
}
