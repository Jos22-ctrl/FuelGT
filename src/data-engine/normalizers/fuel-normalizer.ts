import type { FuelCode, ServiceModality } from '../../shared/types.ts';

function cleanText(input: unknown): string {
  return String(input ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeFuelCode(input: unknown): FuelCode | null {
  const val = cleanText(input);
  if (!val) return null;

  if (val.includes('superior') || val.includes('super') || val === 'premium' || val === 'sup') {
    return 'superior';
  }
  if (val.includes('regular') || val === 'reg' || val === 'corriente') {
    return 'regular';
  }
  if (val.includes('diesel') || val === 'dsl') {
    return 'diesel';
  }
  return null;
}

export function normalizeServiceModality(input: unknown): ServiceModality {
  const val = cleanText(input);
  if (val.includes('auto') || val === 'self' || val === 'self_service') {
    return 'self_service';
  }
  if (val.includes('completo') || val === 'full' || val === 'full_service') {
    return 'full_service';
  }
  return 'unspecified';
}
