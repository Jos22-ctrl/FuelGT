import type { FuelCode, OfficialPriceRecord } from '../shared/types.ts';

export interface MemDepartmentReference {
  superior: OfficialPriceRecord | null;
  regular: OfficialPriceRecord | null;
  diesel: OfficialPriceRecord | null;
  observed_at: string | null;
  source_url: string | null;
}

/**
 * Extrae el registro oficial/monitoreado más reciente del MEM por combustible
 * para un departamento (usado como referencia comparativa honesta en estaciones
 * que aún no cuentan con reporte individual verificado).
 */
export function pickLatestMemReference(
  records: OfficialPriceRecord[]
): MemDepartmentReference {
  const sorted = [...records].sort((a, b) => b.observed_at.localeCompare(a.observed_at));

  const findLatest = (code: FuelCode) =>
    sorted.find((r) => r.fuel_code === code) ?? null;

  const superior = findLatest('superior');
  const regular = findLatest('regular');
  const diesel = findLatest('diesel');

  const dates = [superior?.observed_at, regular?.observed_at, diesel?.observed_at].filter(
    (d): d is string => Boolean(d)
  );
  const latestDate = dates.length > 0 ? dates.sort().reverse()[0] : null;
  const sourceUrl =
    superior?.source_url ?? regular?.source_url ?? diesel?.source_url ?? 'https://www.mem.gob.gt';

  return {
    superior,
    regular,
    diesel,
    observed_at: latestDate,
    source_url: sourceUrl,
  };
}

export function formatMemDelta(stationPrice: number, memPrice: number | null | undefined): string | null {
  if (memPrice == null) return null;
  const diff = Number((stationPrice - memPrice).toFixed(2));
  if (diff === 0) return 'igual a ref. MEM';
  const sign = diff > 0 ? '+' : '-';
  return `${sign}Q${Math.abs(diff).toFixed(2)} vs. MEM`;
}
