import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Minus,
} from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/EmptyState.tsx';
import { apiRequest, buildQueryString } from '../lib/api.ts';
import { formatDateGt, formatGtq, formatGtqDelta, formatPercent } from '../lib/format.ts';
import type { StatisticsResponse } from '../shared/types.ts';

export function StatisticsPage() {
  const [modality, setModality] = useState<'self_service' | 'full_service'>('self_service');

  const { data: stats, isLoading } = useQuery({
    queryKey: ['statistics', 'dep-01', modality],
    queryFn: () =>
      apiRequest<StatisticsResponse>(
        `/statistics${buildQueryString({
          department_id: 'dep-01',
          service_modality: modality,
        })}`
      ),
  });

  // Comparación directa Jutiapa vs Guatemala (diciembre 2026 servicio completo)
  const jutiapaQuery = useQuery({
    queryKey: ['statistics-compare-jutiapa'],
    queryFn: () => apiRequest<StatisticsResponse>('/statistics?department_id=dep-22'),
  });
  const guatemalaFullQuery = useQuery({
    queryKey: ['statistics-compare-gt-full'],
    queryFn: () =>
      apiRequest<StatisticsResponse>(
        '/statistics?department_id=dep-01&service_modality=full_service'
      ),
  });

  const deptComparisonData = [
    {
      region: 'Jutiapa (Prom.)',
      superior:
        jutiapaQuery.data?.fuel_summary.find((f) => f.fuel_code === 'superior')?.official_latest
          ?.price_gtq_gallon ?? 0,
      regular:
        jutiapaQuery.data?.fuel_summary.find((f) => f.fuel_code === 'regular')?.official_latest
          ?.price_gtq_gallon ?? 0,
      diesel:
        jutiapaQuery.data?.fuel_summary.find((f) => f.fuel_code === 'diesel')?.official_latest
          ?.price_gtq_gallon ?? 0,
    },
    {
      region: 'Guatemala (Ref.)',
      superior:
        guatemalaFullQuery.data?.fuel_summary.find((f) => f.fuel_code === 'superior')
          ?.official_latest?.price_gtq_gallon ?? 0,
      regular:
        guatemalaFullQuery.data?.fuel_summary.find((f) => f.fuel_code === 'regular')
          ?.official_latest?.price_gtq_gallon ?? 0,
      diesel:
        guatemalaFullQuery.data?.fuel_summary.find((f) => f.fuel_code === 'diesel')
          ?.official_latest?.price_gtq_gallon ?? 0,
    },
  ].filter((d) => d.superior > 0 || d.regular > 0 || d.diesel > 0);

  const hasOfficialSeries = Boolean(stats && stats.official_series.length > 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Estadísticas y evolución MEM
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Cortes públicos de octubre a diciembre 2026 bajo los Decretos 22-2026 y 31-2026.
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-2xl bg-[#E5E9EE] p-1 sm:w-auto">
          <button
            type="button"
            onClick={() => setModality('self_service')}
            className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
              modality === 'self_service' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
            }`}
          >
            Autoservicio
          </button>
          <button
            type="button"
            onClick={() => setModality('full_service')}
            className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
              modality === 'full_service' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
            }`}
          >
            Servicio completo
          </button>
        </div>
      </div>

      {/* Tendencias acumuladas */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {(stats?.trends ?? []).map((trend) => (
          <div key={trend.fuel_code} className="rounded-2xl border border-[#E2E6EA] bg-white p-4 sm:p-5">
            <div className="text-xs font-semibold text-[#475569]">{trend.fuel_name}</div>
            <div className="mt-2 flex items-center gap-2">
              {trend.direction === 'up' ? (
                <ArrowUpRight className="h-5 w-5 text-[#991B1B]" aria-hidden="true" />
              ) : trend.direction === 'down' ? (
                <ArrowDownRight className="h-5 w-5 text-[#1D4ED8]" aria-hidden="true" />
              ) : (
                <Minus className="h-5 w-5 text-[#64748B]" aria-hidden="true" />
              )}
              <span className="font-mono text-2xl font-bold tabular-nums text-[#0F172A]">
                {trend.direction === 'no_data'
                  ? 'Sin serie'
                  : formatGtqDelta(trend.delta_gtq)}
              </span>
            </div>
            <div className="mt-1 text-[11px] text-[#64748B]">
              {trend.direction === 'no_data'
                ? 'Se requieren al menos dos fechas en esta modalidad.'
                : `${formatPercent(trend.delta_pct)} del ${formatDateGt(trend.period_start)} al ${formatDateGt(trend.period_end)}`}
            </div>
          </div>
        ))}
      </section>

      {isLoading ? (
        <div className="h-72 animate-pulse rounded-2xl border border-[#E2E6EA] bg-white" />
      ) : !hasOfficialSeries ? (
        <EmptyState
          icon={BarChart3}
          title="No hay serie histórica para esta modalidad"
          description="Cambia a Autoservicio para ver la curva pública MEM de octubre a diciembre 2026."
        />
      ) : (
        <section className="rounded-2xl border border-[#E2E6EA] bg-white p-4 sm:p-6">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Evolución histórica MEM (GTQ / galón)
            </h3>
            <p className="text-xs text-[#64748B]">
              Valores de referencia publicados por fecha de corte
            </p>
          </div>
          <div className="h-[280px] w-full sm:h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats!.official_series} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EA" />
                <XAxis
                  dataKey="observed_at"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  tickFormatter={(v) => formatDateGt(String(v)).replace(' 2026', '')}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#475569' }}
                  domain={['auto', 'auto']}
                  tickFormatter={(v) => `Q${v}`}
                />
                <Tooltip
                  formatter={(val: unknown) => [typeof val === 'number' ? formatGtq(val) : '—', '']}
                  labelFormatter={(label) => `Corte: ${formatDateGt(String(label))}`}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="superior"
                  name="Superior"
                  stroke="#1D4ED8"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="regular"
                  name="Regular"
                  stroke="#0284C7"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  connectNulls
                />
                <Line
                  type="monotone"
                  dataKey="diesel"
                  name="Diésel"
                  stroke="#D97706"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Comparación territorial Jutiapa vs Guatemala */}
      {deptComparisonData.length > 0 && (
        <section className="rounded-2xl border border-[#E2E6EA] bg-white p-4 sm:p-6">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-[#0F172A]">
              Jutiapa vs. Guatemala (servicio completo, dic. 2026)
            </h3>
            <p className="text-xs text-[#64748B]">
              Comparativa de promedios departamentales publicados
            </p>
          </div>
          <div className="h-[260px] w-full sm:h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptComparisonData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EA" />
                <XAxis dataKey="region" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 10, fill: '#475569' }} tickFormatter={(v) => `Q${v}`} />
                <Tooltip formatter={(val: unknown) => (typeof val === 'number' ? formatGtq(val) : '—')} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="superior" name="Superior" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="regular" name="Regular" fill="#0284C7" radius={[6, 6, 0, 0]} />
                <Bar dataKey="diesel" name="Diésel" fill="#D97706" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
    </div>
  );
}
