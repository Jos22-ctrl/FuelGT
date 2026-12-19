export interface DateValidationOutcome {
  valid: boolean;
  normalizedDate: string | null;
  error?: string;
}

/**
 * Acepta AAAA-MM-DD, DD/MM/AAAA o DD-MM-AAAA y normaliza a ISO AAAA-MM-DD.
 */
export function validateAndNormalizeDate(rawInput: unknown): DateValidationOutcome {
  const raw = String(rawInput ?? '').trim();
  if (!raw) {
    return { valid: false, normalizedDate: null, error: 'Fecha de observación requerida.' };
  }

  let year: number;
  let month: number;
  let day: number;

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const latamMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (latamMatch) {
    day = Number(latamMatch[1]);
    month = Number(latamMatch[2]);
    year = Number(latamMatch[3]);
  } else {
    return {
      valid: false,
      normalizedDate: null,
      error: `Formato de fecha no reconocido: "${raw}". Usa AAAA-MM-DD o DD/MM/AAAA.`,
    };
  }

  const candidate = new Date(Date.UTC(year, month - 1, day));
  if (
    candidate.getUTCFullYear() !== year ||
    candidate.getUTCMonth() !== month - 1 ||
    candidate.getUTCDate() !== day
  ) {
    return { valid: false, normalizedDate: null, error: `Fecha calendario inválida: "${raw}".` };
  }

  const now = new Date();
  const maxFuture = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  if (year < 2000 || candidate > maxFuture) {
    return {
      valid: false,
      normalizedDate: null,
      error: `Fecha "${raw}" fuera del rango válido (2000 hasta hoy).`,
    };
  }

  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return { valid: true, normalizedDate: `${year}-${mm}-${dd}` };
}
