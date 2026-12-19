import type { RawExtractedRow } from '../../types.ts';

export function buildManualRow(record: Record<string, unknown>): RawExtractedRow[] {
  return [{ rowNumber: 1, raw: record }];
}
