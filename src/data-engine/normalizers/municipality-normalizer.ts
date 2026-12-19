export function normalizeLocationText(input: unknown): string {
  return String(input ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Alias frecuentes en documentos institucionales de Guatemala (ej. Quezada vs Quesada).
 */
export const MUNICIPALITY_ALIASES: Record<string, string> = {
  quezada: 'quesada',
  'asuncion mita': 'asuncion mita',
  'sta catarina mita': 'santa catarina mita',
  'sn jose acatempa': 'san jose acatempa',
  'jutiapa cabecera': 'jutiapa',
  'cabecera departamental': 'jutiapa',
};

export function resolveMunicipalityKey(raw: string | null): string {
  const cleaned = normalizeLocationText(raw);
  return MUNICIPALITY_ALIASES[cleaned] ?? cleaned;
}
