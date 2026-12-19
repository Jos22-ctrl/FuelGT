import crypto from 'node:crypto';
import type { ImportFormat } from '../../shared/types.ts';
import type { RawExtractedRow } from '../types.ts';
import { parseCsvBuffer } from '../parsers/csv-parser.ts';
import { parseExcelBuffer } from '../parsers/excel-parser.ts';
import { parsePdfBuffer } from '../parsers/pdf-parser.ts';

export interface ExtractionResult {
  fileHash: string;
  rows: RawExtractedRow[];
}

export async function runExtraction(
  buffer: Buffer,
  format: ImportFormat
): Promise<ExtractionResult> {
  const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');

  if (format === 'csv') {
    return { fileHash, rows: parseCsvBuffer(buffer) };
  }
  if (format === 'excel') {
    return { fileHash, rows: parseExcelBuffer(buffer) };
  }
  if (format === 'pdf') {
    return { fileHash, rows: await parsePdfBuffer(buffer) };
  }

  throw new Error(`Formato de importación no soportado en extracción automática: ${format}.`);
}
