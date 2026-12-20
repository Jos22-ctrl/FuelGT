import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calculator,
  Database,
  ExternalLink,
  Fuel,
  MapPin,
  Minus,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrandPlaceSearch } from '../components/BrandPlaceSearch.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { TrustBadge } from '../components/TrustBadge.tsx';
import { apiRequest, buildQueryString } from '../lib/api.ts';
import {
  formatDateGt,
  formatGtq,
  formatGtqDelta,
  formatPercent,
  modalityLabel,
} from '../lib/format.ts';
import type {
  FuelCode,
  FuelSummaryItem,
  ServiceModality,
  StatisticsResponse,
} from '../shared/types.ts';

interface LatestPricesResponse {
  department_id: string;
  municipality_id: string | null;
  service_modality: ServiceModality | null;
  used_fallback_modality: boolean;
  last_official_update: string | null;
  last_station_update: string | null;
  fuel_summary: FuelSummaryItem[];
}

const FUEL_ACCENTS: Record<FuelCode, { text: string; bg: string; chart: string }> = {
  superior: { text: 'text-[#1D4ED8]', bg: 'bg-[#EFF6FF]', chart: '#1D4ED8' },
  regular: { text: 'text-[#0369A1]', bg: 'bg-[#E0F2FE]', chart: '#0284C7' },
  diesel: { text: 'text-[#B45309]', bg: 'bg-[#FEF3C7]', chart: '#D97706' },
};

const QUICK_GALLONS = [1, 5, 10, 15];

export function HomePage() {
  const [departmentId, setDepartmentId] = useState<'dep-22' | 'dep-01'>('dep-22');
  const [modality, setModality] = useState<'self_service' | 'full_service'>('full_service');
  const [activeFuel, setActiveFuel] = useState<FuelCode>('regular');
  const [gallons, setGallons] = useState<number>(10);

  const { data: latest, isLoading, isError, error } = useQuery({
    queryKey: ['prices-latest', departmentId, modality],
    queryFn: () =>
      apiRequest<LatestPricesResponse>(
        `/prices/latest${buildQueryString({
          department_id: departmentId,
          service_modality: modality,
        })}`
      ),
  });

  // Serie histórica pública MEM (Área Metropolitana Oct–Dic 2026) para mostrar la tendencia real
  const { data: memTrend } = useQuery({
    queryKey: ['statistics-home-trend'],
    queryFn: () =>
      apiRequest<StatisticsResponse>(
        '/statistics?department_id=dep-01&service_modality=self_service'
      ),
  });

  const selectedSummary =
    latest?.fuel_summary.find((f) => f.fuel_code === activeFuel) ??
    latest?.fuel_summary[0] ??
    null;

  const activePrice = selectedSummary?.official_latest?.price_gtq_gallon ?? null;
  const tankTotal = activePrice !== null ? activePrice * gallons : null;

  const trendDelta = memTrend?.trends.find((t) => t.fuel_code === activeFuel);

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Buscador rápido de marcas, municipios o estaciones */}
      <BrandPlaceSearch />

      {/* Selector táctil de territorio y modalidad (diseño thumb-first) */}
      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium text-[#1D4ED8]">
              Referencia pública MEM · DGH
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              {departmentId === 'dep-22' ? 'Jutiapa' : 'Guatemala (Capital)'}
            </h2>
          </div>

          <div className="grid grid-cols-2 rounded-2xl bg-[#E5E9EE] p-1 sm:w-auto">
            <button
              type="button"
              onClick={() => setDepartmentId('dep-22')}
              className={`min-h-[42px] rounded-xl px-4 text-xs font-semibold transition-all whitespace-nowrap ${
                departmentId === 'dep-22'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569]'
              }`}
            >
              Jutiapa
            </button>
            <button
              type="button"
              onClick={() => setDepartmentId('dep-01')}
              className={`min-h-[42px] rounded-xl px-4 text-xs font-semibold transition-all whitespace-nowrap ${
                departmentId === 'dep-01'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569]'
              }`}
            >
              Guatemala (Ref.)
            </button>
          </div>
        </div>

        {/* Toggle de modalidad (Autoservicio | Servicio completo) + Corte MEM bien espaciado */}
        <div className="flex flex-col gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-xl bg-white p-1 border border-[#E2E6EA]">
            <button
              type="button"
              onClick={() => setModality('self_service')}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                modality === 'self_service'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Autoservicio
            </button>
            <button
              type="button"
              onClick={() => setModality('full_service')}
              className={`min-h-[38px] rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                modality === 'full_service'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              Servicio completo
            </button>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs text-[#64748B]">
            <span>Corte MEM:</span>
            <strong className="font-mono font-medium text-[#0F172A]">
              {formatDateGt(latest?.last_official_update)}
            </strong>
          </div>
        </div>

        {latest?.used_fallback_modality && (
          <p className="rounded-xl border border-[#E2E6EA] bg-white px-3.5 py-2 text-xs text-[#475569]">
            Para Jutiapa solo está disponible el promedio departamental en servicio completo publicado en diciembre de 2026. Cambia a <strong>Guatemala (Ref.)</strong> para ver autoservicio.
          </p>
        )}
      </section>

      {/* Tarjetas de precio por combustible (apiladas / swipe visual en móvil, 3 cols en desktop) */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-[#E2E6EA] bg-white" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Database}
          title="No se pudieron cargar los precios"
          description={(error as Error)?.message || 'Error al consultar el servidor.'}
        />
      ) : (
        <section
          aria-label="Precios oficiales por combustible"
          className="grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4"
        >
          {(latest?.fuel_summary ?? []).map((item) => {
            const accent = FUEL_ACCENTS[item.fuel_code];
            const isSelected = item.fuel_code === activeFuel;
            const delta = item.official_variation_gtq;
            const price = item.official_latest?.price_gtq_gallon;

            return (
              <button
                key={item.fuel_code}
                type="button"
                onClick={() => setActiveFuel(item.fuel_code)}
                className={`flex min-h-[118px] w-full flex-col justify-between rounded-2xl border bg-white p-4 text-left transition-all active:scale-[0.99] sm:p-5 ${
                  isSelected
                    ? 'border-[#1D4ED8] ring-2 ring-[#1D4ED8]/15'
                    : 'border-[#E2E6EA] hover:border-[#CBD2D9]'
                }`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${accent.bg} ${accent.text}`}
                    >
                      <Fuel className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">{item.fuel_name}</div>
                      <div className="text-[11px] text-[#64748B]">
                        {item.official_latest
                          ? modalityLabel(item.official_latest.service_modality)
                          : 'Sin dato'}
                      </div>
                    </div>
                  </div>
                  {item.official_latest && <TrustBadge label={item.official_latest.trust_label} />}
                </div>

                <div className="mt-4 flex w-full items-end justify-between gap-2">
                  <div className="flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-bold tracking-tight tabular-nums text-[#0F172A]">
                      {price !== undefined ? formatGtq(price) : '—'}
                    </span>
                    {price !== undefined && (
                      <span className="text-xs text-[#64748B]">/gal</span>
                    )}
                  </div>

                  <div className="text-right text-[11px]">
                    {delta === null ? (
                      <span className="text-[#64748B]">Prom. dic. 2026</span>
                    ) : delta < 0 ? (
                      <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-[#1D4ED8]">
                        <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatGtqDelta(delta)}
                      </span>
                    ) : delta > 0 ? (
                      <span className="inline-flex items-center gap-0.5 font-mono font-semibold text-[#991B1B]">
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatGtqDelta(delta)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 font-mono text-[#475569]">
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        Q 0.00
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Calculadora de tanque + Evolución Oct-Dic 2026 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Calculadora rápida para móvil */}
        <section className="rounded-2xl border border-[#E2E6EA] bg-white p-5 lg:col-span-2">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
              <Calculator className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">Calcula tu tanque</h3>
              <p className="text-[11px] text-[#64748B]">
                Con {selectedSummary?.fuel_name ?? 'combustible'} en{' '}
                {departmentId === 'dep-22' ? 'Jutiapa' : 'Guatemala'}
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-baseline justify-between border-b border-[#F0F2F4] pb-4">
            <span className="text-xs font-medium text-[#475569]">Total estimado ({gallons} gal)</span>
            <span className="font-mono text-3xl font-bold tabular-nums text-[#1D4ED8]">
              {tankTotal !== null ? formatGtq(tankTotal) : '—'}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-4 gap-2">
              {QUICK_GALLONS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGallons(g)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold font-mono tabular-nums transition-colors ${
                    gallons === g
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#E2E6EA] bg-[#FAFBFC] text-[#334155]'
                  }`}
                >
                  {g} gal
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                <span>Ajuste fino</span>
                <span className="font-mono font-medium text-[#0F172A]">
                  {(gallons * 3.7854).toFixed(1)} litros
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={25}
                step={1}
                value={gallons}
                onChange={(e) => setGallons(Number(e.target.value))}
                aria-label="Cantidad de galones"
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#E2E6EA] accent-[#1D4ED8]"
              />
            </div>
          </div>
        </section>

        {/* Tendencia pública MEM Oct-Dic 2026 */}
        <section className="rounded-2xl border border-[#E2E6EA] bg-white p-5 lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Evolución MEM (octubre – diciembre 2026)
              </h3>
              <p className="text-[11px] text-[#64748B]">
                Serie pública de referencia (autoservicio, Guatemala) bajo Decretos 22-2026 y 31-2026
              </p>
            </div>
            {trendDelta && trendDelta.delta_gtq !== null && (
              <span className="font-mono text-xs font-semibold text-[#1D4ED8]">
                {formatGtqDelta(trendDelta.delta_gtq)} ({formatPercent(trendDelta.delta_pct)})
              </span>
            )}
          </div>

          {memTrend && memTrend.official_series.length > 0 ? (
            <div className="h-[210px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={memTrend.official_series}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="fuelGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={FUEL_ACCENTS[activeFuel].chart} stopOpacity={0.22} />
                      <stop offset="95%" stopColor={FUEL_ACCENTS[activeFuel].chart} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E6EA" vertical={false} />
                  <XAxis
                    dataKey="observed_at"
                    tick={{ fontSize: 10, fill: '#64748B' }}
                    tickFormatter={(v) => formatDateGt(String(v)).replace(' 2026', '')}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#64748B' }}
                    domain={['auto', 'auto']}
                    tickFormatter={(v) => `Q${v}`}
                  />
                  <Tooltip
                    formatter={(val: unknown) =>
                      typeof val === 'number' ? [formatGtq(val), 'Precio MEM'] : ['—', '']
                    }
                    labelFormatter={(label) => formatDateGt(String(label))}
                  />
                  <Area
                    type="monotone"
                    dataKey={activeFuel}
                    stroke={FUEL_ACCENTS[activeFuel].chart}
                    strokeWidth={2.5}
                    fill="url(#fuelGradient)"
                    dot={{ r: 3.5, fill: '#fff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-[210px] animate-pulse rounded-xl bg-[#F3F5F7]" />
          )}
        </section>
      </div>

      {/* Lista de acciones rápidas táctiles (mobile-first Layout B) */}
      <section className="rounded-2xl border border-[#E2E6EA] bg-white overflow-hidden">
        <div className="border-b border-[#F0F2F4] px-5 py-3.5 text-xs font-semibold text-[#475569]">
          Acciones rápidas
        </div>
        <div className="divide-y divide-[#F0F2F4]">
          <Link
            to="/precios"
            className="flex min-h-[60px] items-center justify-between gap-3 px-5 py-3 active:bg-[#F3F5F7] hover:bg-[#FAFBFC] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                <Fuel className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0F172A]">Comparar todos los precios</div>
                <div className="truncate text-xs text-[#64748B]">
                  Jutiapa vs. Guatemala y filtros por combustible y modalidad
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#94A3B8]" aria-hidden="true" />
          </Link>

          <Link
            to="/estaciones"
            className="flex min-h-[60px] items-center justify-between gap-3 px-5 py-3 active:bg-[#F3F5F7] hover:bg-[#FAFBFC] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#1D4ED8]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0F172A]">Mapa de marcas en Jutiapa</div>
                <div className="truncate text-xs text-[#64748B]">
                  Shell, Texaco, Uno, Puma e Independiente con ubicaciones verificadas
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-[#94A3B8]" aria-hidden="true" />
          </Link>

          <a
            href="https://www.mem.gob.gt"
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[60px] items-center justify-between gap-3 px-5 py-3 active:bg-[#F3F5F7] hover:bg-[#FAFBFC] transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3F5F7] text-[#475569]">
                <Database className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#0F172A]">Portal oficial MEM (mem.gob.gt)</div>
                <div className="truncate text-xs text-[#64748B]">
                  Dirección General de Hidrocarburos — Guatemala
                </div>
              </div>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-[#94A3B8]" aria-hidden="true" />
          </a>
        </div>
      </section>
    </div>
  );
}
