import { useQuery } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '../components/EmptyState.tsx';
import { TrustBadge } from '../components/TrustBadge.tsx';
import { apiRequest, buildQueryString } from '../lib/api.ts';
import { formatDateGt, formatGtq, formatGtqDelta, modalityLabel } from '../lib/format.ts';
import type {
  OfficialPriceRecord,
  PaginatedResponse,
  StationPriceRecord,
} from '../shared/types.ts';

type HistoryResponse =
  | ({ kind: 'official' } & PaginatedResponse<OfficialPriceRecord>)
  | ({ kind: 'station' } & PaginatedResponse<StationPriceRecord>);

export function HistoryPage() {
  const [kind, setKind] = useState<'official' | 'station'>('official');
  const [departmentId, setDepartmentId] = useState('all');
  const [fuelCode, setFuelCode] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['prices-history', kind, departmentId, fuelCode, fromDate, toDate],
    queryFn: () =>
      apiRequest<HistoryResponse>(
        `/prices/history${buildQueryString({
          kind,
          department_id: kind === 'official' ? departmentId : 'dep-22',
          fuel_code: fuelCode || undefined,
          from_date: fromDate || undefined,
          to_date: toDate || undefined,
          page_size: 100,
        })}`
      ),
  });

  const items = data?.items ?? [];

  function computeRowDelta(index: number): number | null {
    const current = items[index];
    const prev = items.slice(index + 1).find((row) => {
      if (row.fuel_code !== current.fuel_code) return false;
      if (kind === 'station' && 'station_id' in row && 'station_id' in current) {
        return row.station_id === current.station_id;
      }
      if ('service_modality' in row && 'service_modality' in current) {
        return row.service_modality === current.service_modality;
      }
      return true;
    });
    if (!prev) return null;
    return Number((current.price_gtq_gallon - prev.price_gtq_gallon).toFixed(2));
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-[#0F172A]">
          Historial inmutable
        </h2>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Cada corte público o verificación agrega un registro sin sobrescribir fechas anteriores.
        </p>
      </div>

      {/* Filtros táctiles */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E6EA] bg-white p-4 lg:grid-cols-5">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#475569]">Serie</span>
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as 'official' | 'station')}
            className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs"
          >
            <option value="official">Oficiales (MEM)</option>
            <option value="station">Estaciones</option>
          </select>
        </label>

        {kind === 'official' && (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#475569]">Territorio</span>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs"
            >
              <option value="all">Jutiapa + Guatemala</option>
              <option value="dep-22">Jutiapa</option>
              <option value="dep-01">Guatemala</option>
            </select>
          </label>
        )}

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#475569]">Combustible</span>
          <select
            value={fuelCode}
            onChange={(e) => setFuelCode(e.target.value)}
            className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs"
          >
            <option value="">Todos</option>
            <option value="superior">Superior</option>
            <option value="regular">Regular</option>
            <option value="diesel">Diésel</option>
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#475569]">Desde</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[#475569]">Hasta</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs"
          />
        </label>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-[#E2E6EA] bg-white" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No existen registros históricos en este rango"
          description="Ajusta las fechas o el territorio para ver los cortes públicos disponibles."
        />
      ) : (
        <>
          {/* Tarjetas móviles */}
          <div className="space-y-2.5 md:hidden">
            {items.map((row, index) => {
              const delta = computeRowDelta(index);
              return (
                <article
                  key={row.id}
                  className="rounded-2xl border border-[#E2E6EA] bg-white p-4 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-[#0F172A]">{row.fuel_name}</div>
                    <div className="text-xs text-[#64748B]">
                      {'station_name' in row
                        ? row.station_name
                        : `${row.department_name} · ${modalityLabel(row.service_modality)}`}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[#475569]">
                      {formatDateGt(row.observed_at)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-lg font-bold tabular-nums text-[#0F172A]">
                      {formatGtq(row.price_gtq_gallon)}
                    </div>
                    {delta !== null && (
                      <div
                        className={`font-mono text-[11px] font-semibold ${
                          delta > 0 ? 'text-[#991B1B]' : delta < 0 ? 'text-[#0F5C4D]' : 'text-[#64748B]'
                        }`}
                      >
                        {formatGtqDelta(delta)}
                      </div>
                    )}
                    <div className="mt-1">
                      <TrustBadge label={row.trust_label} />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Tabla desktop */}
          <div className="hidden overflow-hidden rounded-2xl border border-[#E2E6EA] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E2E6EA] bg-[#FAFBFC] text-[11px] font-semibold text-[#475569]">
                  <tr>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3">Combustible</th>
                    <th className="px-4 py-3">{kind === 'official' ? 'Ubicación' : 'Estación'}</th>
                    <th className="px-4 py-3 text-right">Precio (Q/gal)</th>
                    <th className="px-4 py-3 text-right">Variación</th>
                    <th className="px-4 py-3">Modalidad</th>
                    <th className="px-4 py-3">Confianza</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F4]">
                  {items.map((row, index) => {
                    const delta = computeRowDelta(index);
                    return (
                      <tr key={row.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-mono text-[11px] text-[#334155] whitespace-nowrap">
                          {formatDateGt(row.observed_at)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#0F172A] whitespace-nowrap">
                          {row.fuel_name}
                        </td>
                        <td className="px-4 py-3 text-[#334155]">
                          {'station_name' in row
                            ? `${row.station_name} · ${row.municipality_name}`
                            : `${row.municipality_name ?? 'Referencia departamental'} · ${row.department_name}`}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                          {formatGtq(row.price_gtq_gallon)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap ${
                            delta === null
                              ? 'text-[#94A3B8]'
                              : delta > 0
                                ? 'text-[#991B1B]'
                                : delta < 0
                                  ? 'text-[#0F5C4D]'
                                  : 'text-[#475569]'
                          }`}
                        >
                          {delta === null ? '—' : formatGtqDelta(delta)}
                        </td>
                        <td className="px-4 py-3 text-[#475569] whitespace-nowrap">
                          {modalityLabel(row.service_modality)}
                        </td>
                        <td className="px-4 py-3">
                          <TrustBadge label={row.trust_label} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
