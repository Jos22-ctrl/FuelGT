import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Fuel, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { EmptyState } from '../components/EmptyState.tsx';
import { TrustBadge } from '../components/TrustBadge.tsx';
import { usePreferences } from '../context/PreferencesContext.tsx';
import { apiRequest, buildQueryString } from '../lib/api.ts';
import {
  formatDateGt,
  formatGtq,
  modalityLabel,
  officialPriceKindLabel,
} from '../lib/format.ts';
import { formatMemDelta, pickLatestMemReference } from '../lib/mem-reference.ts';
import type {
  Brand,
  Municipality,
  OfficialPriceRecord,
  PaginatedResponse,
  Station,
  StationPriceRecord,
} from '../shared/types.ts';

interface CatalogsResponse {
  brands: Brand[];
  municipalities: Municipality[];
}

const FUEL_CHIPS: Array<{ value: string; label: string }> = [
  { value: '', label: 'Todos' },
  { value: 'superior', label: 'Superior' },
  { value: 'regular', label: 'Regular' },
  { value: 'diesel', label: 'Diésel' },
];

export function PricesPage() {
  const { preferences } = usePreferences();
  const [tab, setTab] = useState<'official' | 'stations'>('official');
  const [departmentId, setDepartmentId] = useState('all');
  const [municipalityId, setMunicipalityId] = useState('');
  const [fuelCode, setFuelCode] = useState(
    preferences.defaultFuel === 'all' ? '' : preferences.defaultFuel
  );
  const [brandId, setBrandId] = useState('');
  const [stationSearch, setStationSearch] = useState('');
  const [modality, setModality] = useState(
    preferences.defaultModality === 'all' ? '' : preferences.defaultModality
  );
  const [sort, setSort] = useState('date_desc');
  const [page, setPage] = useState(1);

  const { data: catalogs } = useQuery({
    queryKey: ['catalogs'],
    queryFn: () => apiRequest<CatalogsResponse>('/catalogs'),
  });

  const officialQuery = useQuery({
    queryKey: ['official-prices', departmentId, municipalityId, fuelCode, modality, sort, page],
    queryFn: () =>
      apiRequest<PaginatedResponse<OfficialPriceRecord>>(
        `/prices/official${buildQueryString({
          department_id: departmentId,
          municipality_id: municipalityId || undefined,
          fuel_code: fuelCode || undefined,
          service_modality: modality || undefined,
          sort,
          page,
          page_size: 25,
        })}`
      ),
    enabled: tab === 'official',
  });

  const stationQuery = useQuery({
    queryKey: ['station-prices', municipalityId, fuelCode, brandId, sort, page],
    queryFn: () =>
      apiRequest<PaginatedResponse<StationPriceRecord>>(
        `/prices/stations${buildQueryString({
          department_id: 'dep-22',
          municipality_id: municipalityId || undefined,
          fuel_code: fuelCode || undefined,
          brand_id: brandId || undefined,
          sort: sort === 'date_asc' ? 'date_desc' : sort,
          page,
          page_size: 25,
        })}`
      ),
    enabled: tab === 'stations',
  });

  const memRefQuery = useQuery({
    queryKey: ['mem-reference-jutiapa'],
    queryFn: () =>
      apiRequest<PaginatedResponse<OfficialPriceRecord>>(
        '/prices/official?department_id=dep-22&page_size=20'
      ),
    enabled: tab === 'stations',
  });

  const verifiedStationsQuery = useQuery({
    queryKey: ['stations-for-prices', municipalityId, brandId, stationSearch],
    queryFn: () =>
      apiRequest<PaginatedResponse<Station>>(
        `/stations${buildQueryString({
          department_id: 'dep-22',
          municipality_id: municipalityId || undefined,
          brand_id: brandId || undefined,
          search: stationSearch.trim() || undefined,
          page_size: 100,
        })}`
      ),
    enabled: tab === 'stations',
  });

  const memReference = useMemo(
    () => pickLatestMemReference(memRefQuery.data?.items ?? []),
    [memRefQuery.data?.items]
  );
  const hasMemReference =
    preferences.showMemBaseline &&
    Boolean(memReference.superior || memReference.regular || memReference.diesel);

  const jutiapaMunicipalities = (catalogs?.municipalities ?? []).filter(
    (m) => m.department_id === 'dep-22'
  );

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div>
        <h2 className="font-display text-xl font-bold text-[#0F172A]">
          Comparador de precios
        </h2>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Referencias públicas del MEM separadas de estaciones individuales.
        </p>
      </div>

      {/* Tabs principales (touch-friendly 44px) */}
      <div role="tablist" className="grid grid-cols-2 rounded-2xl bg-[#E5E9EE] p-1 sm:inline-flex">
        <button
          role="tab"
          type="button"
          aria-selected={tab === 'official'}
          onClick={() => {
            setTab('official');
            setPage(1);
            setSort('date_desc');
          }}
          className={`min-h-[42px] rounded-xl px-4 text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'official'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Oficiales (MEM)
        </button>
        <button
          role="tab"
          type="button"
          aria-selected={tab === 'stations'}
          onClick={() => {
            setTab('stations');
            setPage(1);
            setSort('price_asc');
          }}
          className={`min-h-[42px] rounded-xl px-4 text-xs font-semibold transition-all whitespace-nowrap ${
            tab === 'stations'
              ? 'bg-white text-[#0F172A] shadow-xs'
              : 'text-[#475569] hover:text-[#0F172A]'
          }`}
        >
          Estaciones
        </button>
      </div>

      {/* Tira horizontal de filtros rápidos por combustible (thumb-friendly en móvil, fila completa en PC) */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5 lg:flex-wrap lg:overflow-visible">
        {FUEL_CHIPS.map((chip) => (
          <button
            key={chip.value || 'all'}
            type="button"
            onClick={() => {
              setFuelCode(chip.value);
              setPage(1);
            }}
            className={`min-h-[40px] shrink-0 rounded-xl border px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
              fuelCode === chip.value
                ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                : 'border-[#E2E6EA] bg-white text-[#334155]'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Buscador rápido en pestaña Estaciones */}
      {tab === 'stations' && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#1D4ED8]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={stationSearch}
            onChange={(e) => {
              setStationSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar marca, estación o lugar (ej. Puma, Shell, Mita...)"
            aria-label="Buscar marca, estación o lugar"
            className="h-11 w-full rounded-2xl border border-[#CBD2D9] bg-white pl-10 pr-10 text-xs text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
          />
          {stationSearch && (
            <button
              type="button"
              onClick={() => setStationSearch('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#F0F2F4] text-[#475569] hover:text-[#0F172A]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Filtros complementarios */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E2E6EA] bg-white p-4 lg:grid-cols-4">
        {tab === 'official' ? (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#475569]">Departamento</span>
            <select
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setMunicipalityId('');
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value="all">Jutiapa + Guatemala</option>
              <option value="dep-22">Jutiapa</option>
              <option value="dep-01">Guatemala (Ref. capital)</option>
            </select>
          </label>
        ) : (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#475569]">Municipio (Jutiapa)</span>
            <select
              value={municipalityId}
              onChange={(e) => {
                setMunicipalityId(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value="">Todos</option>
              {jutiapaMunicipalities.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {tab === 'official' ? (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#475569]">Modalidad</span>
            <select
              value={modality}
              onChange={(e) => {
                setModality(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value="">Todas</option>
              <option value="self_service">Autoservicio</option>
              <option value="full_service">Servicio completo</option>
            </select>
          </label>
        ) : (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-medium text-[#475569]">Marca</span>
            <select
              value={brandId}
              onChange={(e) => {
                setBrandId(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
            >
              <option value="">Todas</option>
              {(catalogs?.brands ?? []).map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="col-span-2 flex flex-col gap-1 lg:col-span-2">
          <span className="text-[11px] font-medium text-[#475569]">Ordenar por</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-10 rounded-xl border border-[#CBD2D9] bg-white px-2.5 text-xs text-[#0F172A]"
          >
            <option value="date_desc">Fecha más reciente</option>
            <option value="price_asc">Menor precio (Q/gal)</option>
            <option value="price_desc">Mayor precio (Q/gal)</option>
          </select>
        </label>
      </div>

      {/* Contenido Oficiales: tarjetas en móvil, tabla en desktop */}
      {tab === 'official' &&
        (officialQuery.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl border border-[#E2E6EA] bg-white" />
            ))}
          </div>
        ) : !officialQuery.data?.items.length ? (
          <EmptyState
            icon={Fuel}
            title="No hay precios oficiales para este filtro"
            description="Prueba cambiando de modalidad o departamento para consultar los registros públicos del MEM."
          />
        ) : (
          <>
            {/* Vista Mobile: Tarjetas limpias apiladas */}
            <div className="space-y-3 md:hidden">
              {officialQuery.data.items.map((row) => (
                <article
                  key={row.id}
                  className="rounded-2xl border border-[#E2E6EA] bg-white p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">{row.fuel_name}</div>
                      <div className="mt-0.5 text-xs text-[#64748B]">
                        {row.department_name} · {modalityLabel(row.service_modality)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-xl font-bold tabular-nums text-[#0F172A]">
                        {formatGtq(row.price_gtq_gallon)}
                      </div>
                      <div className="text-[10px] text-[#64748B]">por galón</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F2F4] pt-2.5 text-[11px] text-[#475569]">
                    <span className="font-mono">{formatDateGt(row.observed_at)}</span>
                    <div className="flex items-center gap-2">
                      {row.source_url && (
                        <a
                          href={row.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#1D4ED8]"
                        >
                          MEM <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <TrustBadge label={row.trust_label} />
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {/* Vista Desktop: Tabla de alta densidad */}
            <div className="hidden overflow-hidden rounded-2xl border border-[#E2E6EA] bg-white md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E6EA] bg-[#FAFBFC] text-[11px] font-semibold text-[#475569]">
                    <tr>
                      <th className="px-4 py-3">Combustible</th>
                      <th className="px-4 py-3 text-right">Precio (Q/gal)</th>
                      <th className="px-4 py-3">Ubicación</th>
                      <th className="px-4 py-3">Categoría / Modalidad</th>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Fuente</th>
                      <th className="px-4 py-3">Confianza</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F4]">
                    {officialQuery.data.items.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3 font-semibold text-[#0F172A] whitespace-nowrap">
                          {row.fuel_name}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#0F172A] whitespace-nowrap">
                          {formatGtq(row.price_gtq_gallon)}
                        </td>
                        <td className="px-4 py-3 text-[#334155]">
                          {row.municipality_name ?? 'Referencia departamental'}
                          <span className="text-[#64748B]"> · {row.department_name}</span>
                        </td>
                        <td className="px-4 py-3 text-[#475569]">
                          {officialPriceKindLabel(row.price_kind)} ·{' '}
                          {modalityLabel(row.service_modality)}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-[#475569] whitespace-nowrap">
                          {formatDateGt(row.observed_at)}
                        </td>
                        <td className="px-4 py-3 text-[#475569]">
                          <div className="flex items-center gap-1">
                            <span className="max-w-[180px] truncate">{row.source_name}</span>
                            {row.source_url && (
                              <a
                                href={row.source_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label="Abrir fuente oficial MEM"
                                className="text-[#1D4ED8]"
                              >
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <TrustBadge label={row.trust_label} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <PaginationFooter
              page={officialQuery.data.page}
              totalPages={officialQuery.data.total_pages}
              total={officialQuery.data.total}
              onChange={setPage}
            />
          </>
        ))}

      {/* Contenido Estaciones Individuales */}
      {tab === 'stations' &&
        (stationQuery.isLoading || verifiedStationsQuery.isLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl border border-[#E2E6EA] bg-white" />
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Banda de referencia oficial MEM para Jutiapa */}
            {hasMemReference && (
              <div className="rounded-2xl border border-[#1D4ED8]/25 bg-[#EFF6FF]/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-[#1D4ED8]">
                      Referencia oficial MEM · Departamento de Jutiapa
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#475569]">
                      Promedio departamental (servicio completo,{' '}
                      {memReference.observed_at ? formatDateGt(memReference.observed_at) : 'vigente'}).
                      Se muestra como referencia en estaciones que aún no tienen reporte individual verificado.
                    </p>
                  </div>
                  {memReference.source_url && (
                    <a
                      href={memReference.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Fuente MEM
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3">
                  <div className="rounded-xl border border-[#1D4ED8]/15 bg-white px-3 py-2.5 text-center">
                    <div className="text-[10px] font-medium text-[#64748B]">Superior</div>
                    <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#0F172A] sm:text-lg">
                      {formatGtq(memReference.superior?.price_gtq_gallon)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#1D4ED8]/15 bg-white px-3 py-2.5 text-center">
                    <div className="text-[10px] font-medium text-[#64748B]">Regular</div>
                    <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#0F172A] sm:text-lg">
                      {formatGtq(memReference.regular?.price_gtq_gallon)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#1D4ED8]/15 bg-white px-3 py-2.5 text-center">
                    <div className="text-[10px] font-medium text-[#64748B]">Diésel</div>
                    <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-[#0F172A] sm:text-lg">
                      {formatGtq(memReference.diesel?.price_gtq_gallon)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Reportes individuales verificados (si existen) */}
            {stationQuery.data && stationQuery.data.items.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                  Reportes individuales verificados ({stationQuery.data.items.length})
                </h4>
                {stationQuery.data.items.map((row) => {
                  const memBase =
                    row.fuel_code === 'superior'
                      ? memReference.superior?.price_gtq_gallon
                      : row.fuel_code === 'regular'
                        ? memReference.regular?.price_gtq_gallon
                        : memReference.diesel?.price_gtq_gallon;
                  const delta = formatMemDelta(row.price_gtq_gallon, memBase);
                  return (
                    <article
                      key={row.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-[#E2E6EA] bg-white p-4"
                    >
                      <div>
                        <div className="text-sm font-bold text-[#0F172A]">{row.station_name}</div>
                        <div className="text-xs text-[#64748B]">
                          {row.brand_name} · {row.municipality_name} · {row.fuel_name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-[#475569]">
                          <span>
                            {formatDateGt(row.observed_at)} · {modalityLabel(row.service_modality)}
                          </span>
                          {delta && (
                            <span className="font-semibold text-[#1D4ED8]">{delta}</span>
                          )}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono text-xl font-bold tabular-nums text-[#0F172A]">
                          {formatGtq(row.price_gtq_gallon)}
                        </div>
                        <div className="mt-1">
                          <TrustBadge label={row.trust_label} />
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Estaciones verificadas de Jutiapa con precio de referencia MEM cuando no hay reporte propio */}
            {(() => {
              const verifiedStations = verifiedStationsQuery.data?.items ?? [];
              const reportedStationIds = new Set(
                (stationQuery.data?.items ?? []).map((r) => r.station_id)
              );
              const stationsWithMemBaseline = verifiedStations.filter(
                (s) => !reportedStationIds.has(s.id)
              );

              if (stationsWithMemBaseline.length === 0 && !stationQuery.data?.items.length) {
                return (
                  <EmptyState
                    icon={Fuel}
                    title="Sin estaciones para este filtro"
                    description="Prueba seleccionando otro municipio o marca para ver la referencia MEM aplicada."
                  />
                );
              }

              if (stationsWithMemBaseline.length === 0) return null;

              const selectedFuelPrice =
                fuelCode === 'superior'
                  ? memReference.superior?.price_gtq_gallon
                  : fuelCode === 'regular'
                    ? memReference.regular?.price_gtq_gallon
                    : fuelCode === 'diesel'
                      ? memReference.diesel?.price_gtq_gallon
                      : null;

              return (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-[#475569]">
                      Estaciones en Jutiapa basadas en referencia MEM ({stationsWithMemBaseline.length})
                    </h4>
                    <Link
                      to="/colaboradores"
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                    >
                      Reportar precio real →
                    </Link>
                  </div>

                  {stationsWithMemBaseline.map((station) => {
                    return (
                      <article
                        key={station.id}
                        className="flex flex-col gap-3 rounded-2xl border border-[#E2E6EA] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3">
                          <BrandLogo brandId={station.brand_id} size={42} />
                          <div>
                            <div className="text-sm font-bold text-[#0F172A]">
                              {station.commercial_name}
                            </div>
                            <div className="text-xs text-[#64748B]">
                              {station.brand_name} · {station.municipality_name}
                            </div>
                            <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#1D4ED8]">
                              <span className="rounded bg-[#EFF6FF] px-1.5 py-0.5">
                                Ref. MEM Jutiapa
                              </span>
                              <span className="font-normal text-[#64748B]">
                                sin reporte individual aún
                              </span>
                            </div>
                          </div>
                        </div>

                        {hasMemReference && (
                          selectedFuelPrice !== null && selectedFuelPrice !== undefined ? (
                            <div className="text-left sm:text-right">
                              <div className="font-mono text-xl font-bold tabular-nums text-[#0F172A]">
                                {formatGtq(selectedFuelPrice)}
                              </div>
                              <div className="text-[10px] text-[#64748B]">
                                por galón (ref. MEM)
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-3 gap-2 text-center sm:gap-3">
                              <div className="rounded-lg bg-[#F8FAFC] px-2.5 py-1.5">
                                <div className="text-[9px] font-medium text-[#64748B]">SUP</div>
                                <div className="font-mono text-xs font-bold tabular-nums text-[#0F172A]">
                                  {formatGtq(memReference.superior?.price_gtq_gallon)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-[#F8FAFC] px-2.5 py-1.5">
                                <div className="text-[9px] font-medium text-[#64748B]">REG</div>
                                <div className="font-mono text-xs font-bold tabular-nums text-[#0F172A]">
                                  {formatGtq(memReference.regular?.price_gtq_gallon)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-[#F8FAFC] px-2.5 py-1.5">
                                <div className="text-[9px] font-medium text-[#64748B]">DIÉ</div>
                                <div className="font-mono text-xs font-bold tabular-nums text-[#0F172A]">
                                  {formatGtq(memReference.diesel?.price_gtq_gallon)}
                                </div>
                              </div>
                            </div>
                          )
                        )}
                      </article>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        ))}
    </div>
  );
}

function PaginationFooter({
  page,
  totalPages,
  total,
  onChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-[#E2E6EA] bg-white px-4 py-3 text-xs text-[#475569]">
      <span className="font-mono tabular-nums">
        {total} reg. · Pág. {page}/{totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
          className="min-h-[38px] rounded-xl border border-[#CBD2D9] bg-white px-3.5 text-xs font-semibold text-[#0F172A] disabled:opacity-40"
        >
          Anterior
        </button>
        <button
          type="button"
          onClick={() => onChange(page + 1)}
          disabled={page >= totalPages}
          className="min-h-[38px] rounded-xl border border-[#CBD2D9] bg-white px-3.5 text-xs font-semibold text-[#0F172A] disabled:opacity-40"
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}
