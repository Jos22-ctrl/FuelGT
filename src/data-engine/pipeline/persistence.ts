import type { PipelineContext, PipelineRunResult } from '../types.ts';
import { runExtraction } from './extraction.ts';
import { runNormalization } from './normalization.ts';
import { runValidation } from './validation.ts';

/**
 * Orquesta las etapas del Data Engine con soporte a fallos parciales y
 * reintentos controlados para operaciones transitorias de lectura/extracción.
 */
export async function executeDataEnginePipeline(
  buffer: Buffer,
  ctx: PipelineContext,
  maxRetries = 2
): Promise<PipelineRunResult> {
  let attempt = 0;
  let lastError: unknown;

  while (attempt <= maxRetries) {
    try {
      const { fileHash, rows } = await runExtraction(buffer, ctx.format);
      const normalized = runNormalization(rows);
      const { validRows, duplicates, errors } = runValidation(normalized, ctx);

      return {
        file_hash: fileHash,
        rows_total: rows.length,
        rows_valid: validRows.length,
        rows_duplicates: duplicates,
        rows_rejected: errors.length,
        valid_rows: validRows,
        errors,
      };
    } catch (err) {
      lastError = err;
      attempt++;
      if (attempt > maxRetries) break;
      await new Promise((resolve) => setTimeout(resolve, 150 * attempt));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Error inesperado ejecutando el motor de procesamiento.');
}
