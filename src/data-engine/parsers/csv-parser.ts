import Papa from 'papaparse';
import type { RawExtractedRow } from '../types.ts';

export function parseCsvBuffer(buffer: Buffer): RawExtractedRow[] {
  const text = buffer.toString('utf-8').replace(/^\uFEFF/, '');
  const result = Papa.parse<Record<string, unknown>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  });

  if (result.errors.length > 0 && result.data.length === 0) {
    throw new Error(`No se pudo procesar el archivo CSV: ${result.errors[0].message}`);
  }

  return result.data.map((raw, index) => ({
    rowNumber: index + 2, // +1 header, +1 base-1
    raw,
  }));
}
