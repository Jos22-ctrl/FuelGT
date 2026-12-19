import { extractText } from 'unpdf';
import type { RawExtractedRow } from '../types.ts';

/**
 * Extractor tabular defensivo para boletines PDF (ej. MEM Guatemala).
 * Extrae texto del PDF y detecta líneas que contengan combustible, precio en Q
 * y fecha opcional. Las filas ambiguas no se publican automáticamente.
 */
export async function parsePdfBuffer(buffer: Buffer): Promise<RawExtractedRow[]> {
  const uint8 = new Uint8Array(buffer);
  const { text } = await extractText(uint8, { mergePages: true });
  const fullText = Array.isArray(text) ? text.join('\n') : String(text ?? '');

  if (!fullText.trim()) {
    throw new Error(
      'El PDF no contiene texto seleccionable (puede ser un documento escaneado como imagen). Conviértelo a CSV/Excel antes de importar.'
    );
  }

  const lines = fullText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  // Detectar fecha global del boletín si existe (DD/MM/AAAA o AAAA-MM-DD)
  let detectedDate = '';
  for (const line of lines.slice(0, 25)) {
    const match = line.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})/);
    if (match) {
      detectedDate = match[1];
      break;
    }
  }

  const extracted: RawExtractedRow[] = [];
  let rowNumber = 1;

  for (const line of lines) {
    const lower = line.toLowerCase();
    const hasFuel =
      lower.includes('superior') || lower.includes('regular') || lower.includes('diésel') || lower.includes('diesel');
    const priceMatch = line.match(/Q?\.?\s*(\d{2,3}[.,]\d{2})/);
    if (!hasFuel || !priceMatch) continue;

    const lineDate = line.match(/(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})/)?.[1] ?? detectedDate;
    const fuel = lower.includes('superior')
      ? 'superior'
      : lower.includes('regular')
        ? 'regular'
        : 'diesel';

    const modality = lower.includes('auto')
      ? 'self_service'
      : lower.includes('completo')
        ? 'full_service'
        : 'unspecified';

    const municipalityMatch = lower.includes('jutiapa') ? 'Jutiapa' : '';

    extracted.push({
      rowNumber: rowNumber++,
      raw: {
        combustible: fuel,
        precio: priceMatch[1],
        unidad: 'GTQ/galón',
        fecha: lineDate,
        modalidad: modality,
        departamento: municipalityMatch ? 'Jutiapa' : '',
        municipio: municipalityMatch,
        notas: `Extraído de PDF: ${line.slice(0, 140)}`,
      },
    });
  }

  return extracted;
}
