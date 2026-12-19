import type {
  FuelCode,
  FuelSummaryItem,
  Municipality,
  OfficialPriceRecord,
  Station,
  StationPriceRecord,
  StatisticsResponse,
} from '../shared/types.ts';

const FUELS: Array<{ code: FuelCode; name: string }> = [
  { code: 'superior', name: 'Gasolina superior' },
  { code: 'regular', name: 'Gasolina regular' },
  { code: 'diesel', name: 'Diésel' },
];

export function computeStatistics(params: {
  department_id: string | null;
  municipality_id: string | null;
  officialPrices: OfficialPriceRecord[];
  stationPrices: StationPriceRecord[];
  municipalities: Municipality[];
  stations: Station[];
}): StatisticsResponse {
  const { department_id, municipality_id, officialPrices, stationPrices, municipalities, stations } =
    params;

  const fuel_summary: FuelSummaryItem[] = FUELS.map(({ code, name }) => {
    const offList = officialPrices
      .filter((p) => p.fuel_code === code)
      .sort((a, b) => b.observed_at.localeCompare(a.observed_at));

    const official_latest = offList[0] ?? null;
    const official_previous =
      offList.find((p) => official_latest && p.observed_at < official_latest.observed_at) ?? null;

    const official_variation_gtq =
      official_latest && official_previous
        ? Number((official_latest.price_gtq_gallon - official_previous.price_gtq_gallon).toFixed(2))
        : null;

    const official_variation_pct =
      official_latest && official_previous && official_previous.price_gtq_gallon > 0
        ? Number(
            (
              ((official_latest.price_gtq_gallon - official_previous.price_gtq_gallon) /
                official_previous.price_gtq_gallon) *
              100
            ).toFixed(2)
          )
        : null;

    // Tomar el precio más reciente de cada estación individual (no promedios engañosos)
    const latestPerStation = new Map<string, StationPriceRecord>();
    for (const sp of stationPrices) {
      if (sp.fuel_code !== code) continue;
      const existing = latestPerStation.get(sp.station_id);
      if (!existing || sp.observed_at > existing.observed_at) {
        latestPerStation.set(sp.station_id, sp);
      }
    }
    const individualList = [...latestPerStation.values()].sort(
      (a, b) => a.price_gtq_gallon - b.price_gtq_gallon
    );

    return {
      fuel_code: code,
      fuel_name: name,
      official_latest,
      official_previous,
      official_variation_gtq,
      official_variation_pct,
      station_min: individualList[0] ?? null,
      station_max: individualList.length > 0 ? individualList[individualList.length - 1] : null,
      station_sample_count: individualList.length,
    };
  });

  // Serie histórica de precios oficiales (agrupada por fecha exacta)
  const officialDates = [...new Set(officialPrices.map((p) => p.observed_at))].sort();
  const official_series = officialDates.map((date) => {
    const dayRows = officialPrices.filter((p) => p.observed_at === date);
    const pick = (code: FuelCode) => {
      const exact = dayRows.find((r) => r.fuel_code === code);
      return exact ? exact.price_gtq_gallon : null;
    };
    return {
      observed_at: date,
      superior: pick('superior'),
      regular: pick('regular'),
      diesel: pick('diesel'),
    };
  });

  // Serie histórica de rango mínimo/máximo observado en estaciones (nunca ocultando rango real)
  const stationDates = [...new Set(stationPrices.map((p) => p.observed_at))].sort();
  const station_series = stationDates.map((date) => {
    const dayRows = stationPrices.filter((p) => p.observed_at === date);
    const bounds = (code: FuelCode) => {
      const vals = dayRows
        .filter((r) => r.fuel_code === code)
        .map((r) => r.price_gtq_gallon)
        .sort((a, b) => a - b);
      if (vals.length === 0) return { min: null, max: null };
      return { min: vals[0], max: vals[vals.length - 1] };
    };
    const sup = bounds('superior');
    const reg = bounds('regular');
    const die = bounds('diesel');
    return {
      observed_at: date,
      superior_min: sup.min,
      regular_min: reg.min,
      diesel_min: die.min,
      superior_max: sup.max,
      regular_max: reg.max,
      diesel_max: die.max,
    };
  });

  const municipality_comparison = municipalities.map((mun) => {
    const munOff = officialPrices.filter((p) => p.municipality_id === mun.id);
    const munSta = stationPrices.filter((p) => p.municipality_id === mun.id);
    const offLatest = (code: FuelCode) =>
      munOff
        .filter((p) => p.fuel_code === code)
        .sort((a, b) => b.observed_at.localeCompare(a.observed_at))[0]?.price_gtq_gallon ?? null;
    const staMin = (code: FuelCode) => {
      const vals = munSta
        .filter((p) => p.fuel_code === code)
        .map((p) => p.price_gtq_gallon)
        .sort((a, b) => a - b);
      return vals[0] ?? null;
    };
    return {
      municipality_id: mun.id,
      municipality_name: mun.name,
      superior_official: offLatest('superior'),
      regular_official: offLatest('regular'),
      diesel_official: offLatest('diesel'),
      superior_station_min: staMin('superior'),
      regular_station_min: staMin('regular'),
      diesel_station_min: staMin('diesel'),
      stations_count: stations.filter((s) => s.municipality_id === mun.id).length,
    };
  });

  const trends = FUELS.map(({ code, name }) => {
    const ordered = officialPrices
      .filter((p) => p.fuel_code === code)
      .sort((a, b) => a.observed_at.localeCompare(b.observed_at));
    if (ordered.length < 2) {
      return {
        fuel_code: code,
        fuel_name: name,
        direction: 'no_data' as const,
        delta_gtq: null,
        delta_pct: null,
        period_start: ordered[0]?.observed_at ?? null,
        period_end: ordered[0]?.observed_at ?? null,
      };
    }
    const first = ordered[0];
    const last = ordered[ordered.length - 1];
    const delta_gtq = Number((last.price_gtq_gallon - first.price_gtq_gallon).toFixed(2));
    const delta_pct =
      first.price_gtq_gallon > 0
        ? Number(((delta_gtq / first.price_gtq_gallon) * 100).toFixed(2))
        : null;
    return {
      fuel_code: code,
      fuel_name: name,
      direction: delta_gtq > 0 ? ('up' as const) : delta_gtq < 0 ? ('down' as const) : ('flat' as const),
      delta_gtq,
      delta_pct,
      period_start: first.observed_at,
      period_end: last.observed_at,
    };
  });

  return {
    department_id,
    municipality_id,
    fuel_summary,
    official_series,
    station_series,
    municipality_comparison,
    trends,
  };
}
