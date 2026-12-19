import * as XLSX from 'xlsx';
import type { RawExtractedRow } from '../types.ts';

export function parseExcelBuffer(buffer: Buffer): RawExtractedRow[] {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: false });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('El libro de Excel no contiene hojas legibles.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: '',
    raw: false,
  });

  return rows
    .filter((row) => Object.values(row).some((v) => String(v ?? '').trim() !== ''))
    .map((raw, index) => {
      const cleaned: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(raw)) {
        cleaned[key.trim()] = value;
      }
      return { rowNumber: index + 2, raw: cleaned };
    });
}
